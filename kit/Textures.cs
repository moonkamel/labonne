using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading.Tasks;

// Convertit les images du pack en TGA, aux emplacements que lit Xash3D.
// liste.txt : "image|chemin 1|chemin 2..." (chemins relatifs, sans extension)
public static class NsrTextures
{
    // Xash3D éclaircit au chargement les images d'origine opaques (texgamma 2.0, gamma 2.95 dans NS), mais pas celles
    // de materials/ : sans cette correction, le jeu serait nettement plus sombre qu'avec les images d'origine.
    static readonly byte[] Gamma = MakeGamma();
    static byte[] MakeGamma()
    {
        byte[] t = new byte[256];
        for (int i = 0; i < 256; i++) t[i] = (byte)(Math.Pow(i / 255.0, 2.0 / 2.95) * 255.0);
        return t;
    }

    static byte[] Brighten(byte[] tga)
    {
        byte[] o = (byte[])tga.Clone();
        for (int i = 18; i < o.Length; i++) o[i] = Gamma[o[i]];
        return o;
    }

    public static int Convert(string pack, string destination)
    {
        string[] lines = File.ReadAllLines(Path.Combine(pack, "liste.txt"));
        string root = Path.GetFullPath(destination) + Path.DirectorySeparatorChar;
        int count = 0;
        bool full = Path.GetFileName(pack.TrimEnd('/', '\\')) == "textures-cartes";
        // les images peuvent être réparties dans images, images-1, images-2...
        Dictionary<string, string> images = new Dictionary<string, string>();
        foreach (string dir in Directory.GetDirectories(pack, "images*"))
            foreach (string f in Directory.GetFiles(dir)) images[Path.GetFileName(f)] = f;
        Parallel.ForEach(lines, new ParallelOptions { MaxDegreeOfParallelism = Math.Min(8, Math.Max(1, Environment.ProcessorCount - 1)) }, line =>
        {
            string[] parts = line.Split('|');
            if (parts.Length < 2) return;
            byte[] tga = ToTga(images[parts[0]]);
            byte[] material = tga[16] == 24 ? Brighten(tga) : tga;   // 24 bits : image opaque
            bool relief = tga[16] == 32 && Path.GetFileNameWithoutExtension(parts[0]).EndsWith("_nsr");
            byte[] wall = null;
            for (int i = 1; i < parts.Length && wall == null; i++)
                if (tga[16] == 24 && IsWall(parts[i])) wall = Compress(WallRelief(tga, parts[0].Contains("-x2.") ? 0.5f : 1f), true, 64);
            byte[] small = relief ? Heights(tga) : null, dds = relief || tga[16] == 24 ? Compress(material, relief, 256) : null;
            // murs en pleine taille : le moteur lit le .dds ; le .tga de secours, non compressé, est réduit pour tenir en mémoire
            if (full && dds != null) small = Half(material);
            for (int i = 1; i < parts.Length; i++)
            {
                string path = Path.GetFullPath(Path.Combine(root, parts[i] + ".tga"));
                if (!path.StartsWith(root, StringComparison.OrdinalIgnoreCase)) throw new InvalidDataException("Chemin refusé : " + parts[i]);
                Directory.CreateDirectory(Path.GetDirectoryName(path));
                bool inGame = parts[i].StartsWith("ns/materials/");
                File.WriteAllBytes(path, inGame ? (small ?? material) : tga);
                string packed = path.Substring(0, path.Length - 4) + ".dds";
                if (inGame && dds != null) File.WriteAllBytes(packed, dds); else File.Delete(packed);
                packed = path.Substring(0, path.Length - 4) + "_nsr.dds";
                if (IsWall(parts[i])) { if (wall != null) File.WriteAllBytes(packed, wall); else File.Delete(packed); }
                System.Threading.Interlocked.Increment(ref count);
            }
        });
        return count;
    }

    public static byte[] ToTga(string file)
    {
        using (Bitmap bmp = new Bitmap(file))
        {
            bool alpha = Image.IsAlphaPixelFormat(bmp.PixelFormat);
            int bpp = alpha ? 4 : 3, w = bmp.Width, h = bmp.Height, row = w * bpp;
            byte[] o = new byte[18 + row * h];
            o[2] = 2;
            o[12] = (byte)w; o[13] = (byte)(w >> 8); o[14] = (byte)h; o[15] = (byte)(h >> 8);
            o[16] = (byte)(bpp * 8); o[17] = (byte)(alpha ? 8 : 0);
            BitmapData d = bmp.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadOnly, alpha ? PixelFormat.Format32bppArgb : PixelFormat.Format24bppRgb);
            try
            {
                // TGA : première ligne en bas
                for (int y = 0; y < h; y++) Marshal.Copy(new IntPtr(d.Scan0.ToInt64() + (long)y * d.Stride), o, 18 + (h - 1 - y) * row, row);
            }
            finally { bmp.UnlockBits(d); }
            return o;
        }
    }

    // ---- pour ref_nsr : images déjà compressées (DXT1, reliefs en DXT5), le jeu les charge telles quelles ----

    // hauteurs d'un relief, en 256 x 256 : déplacent les sommets des modèles
    static byte[] Heights(byte[] tga)
    {
        int w = tga[12] | tga[13] << 8, h = tga[14] | tga[15] << 8, sx = w / 256, sy = h / 256;
        if (sx < 1 || sy < 1) return null;
        byte[] o = new byte[18 + 256 * 256 * 4];
        Array.Copy(tga, o, 18); o[12] = 0; o[13] = 1; o[14] = 0; o[15] = 1;
        for (int y = 0; y < 256; y++) for (int x = 0; x < 256; x++)
        {
            int sum = 0;
            for (int j = 0; j < sy; j++) for (int i = 0; i < sx; i++) sum += tga[18 + ((y * sy + j) * w + x * sx + i) * 4 + 3];
            o[18 + (y * 256 + x) * 4 + 3] = (byte)(sum / (sx * sy));
        }
        return o;
    }

    // murs, sols et plafonds des cartes, sauf l'eau
    static bool IsWall(string path)
    {
        return (path.StartsWith("ns/materials/common/") || path.StartsWith("ns/materials/maps/")) && !Path.GetFileName(path).StartsWith("!");
    }

    // relief d'un mur lu dans sa peinture : ce qui est plus sombre que son entourage est creux. Même format que relief.py et metal.py
    // (pente x, pente y, brillance, hauteur) ; k : taille du détail (1 pour une image agrandie 4 fois).
    static byte[] WallRelief(byte[] tga, float k)
    {
        int w = tga[12] | tga[13] << 8, h = tga[14] | tga[15] << 8, n = w * h;
        float[] L = new float[n], sat = new float[n], t = new float[n];
        for (int i = 0, s = 18; i < n; i++, s += 3)
        {
            float r = tga[s + 2], g = tga[s + 1], b = tga[s], mx = Math.Max(r, Math.Max(g, b)), mn = Math.Min(r, Math.Min(g, b));
            L[i] = (float)Math.Pow((r * .3f + g * .59f + b * .11f) / 255, .678); sat[i] = (mx - mn) / Math.Max(mx, 12);
        }
        float[] scale = { 1.1f, 2.6f, 6, 15 }, weight = { .34f, .40f, .38f, .22f };
        for (int q = 0; q < 4; q++)
        {
            float[] a = Blur(L, w, h, scale[q] * k), b = Blur(L, w, h, scale[q] * 2.2f * k), e = new float[n];
            for (int i = 0; i < n; i++) { a[i] -= b[i]; e[i] = a[i] * a[i]; }
            e = Blur(e, w, h, scale[q] * 6 * k);
            for (int i = 0; i < n; i++)
            {
                // un seuil écarte le grain de la peinture
                float m = (float)Math.Sqrt(e[i]), d = Math.Max(Math.Abs(a[i]) - .006f - .22f * m, 0) * Math.Sign(a[i]);
                t[i] += weight[q] * (float)Math.Tanh(d / (1.5f * m + .025f));
            }
        }
        // grain fin, invisible de loin, pour que la paroi ne soit pas lisse de près
        float[] grain = new float[n]; uint seed = 7;
        for (int i = 0; i < n; i++) { seed = seed * 1664525 + 1013904223; grain[i] = (seed >> 8) / 16777216f - .5f; }
        grain = Blur(grain, w, h, .9f);
        float[] soft = Blur(L, w, h, 2 * k), wide = Blur(L, w, h, 40 * k), sat2 = Blur(sat, w, h, 4 * k);
        for (int i = 0; i < n; i++)
        {
            float lamp = Math.Min(1, Math.Max(0, (.97f - soft[i]) * 8));   // une lampe reste lisse
            t[i] = (float)Math.Tanh(t[i] * 1.15f) * lamp;
        }
        float[] high = Blur(t, w, h, 1.2f * k);
        byte[] o = new byte[18 + n * 4];
        Array.Copy(tga, o, 18); o[16] = 32; o[17] = 8;
        for (int y = 0; y < h; y++) for (int x = 0; x < w; x++)
        {
            int i = y * w + x, l = y * w + (x + w - 1) % w, r = y * w + (x + 1) % w, u = (y + 1) % h * w + x, d = (y + h - 1) % h * w + x;   // première ligne en bas
            float gx = (t[r] - t[l]) * .62f + (grain[r] - grain[l]) * .22f, gy = (t[d] - t[u]) * .62f + (grain[d] - grain[u]) * .22f;
            // métal gris : brillant ; couleur, mousse, rouille : mat ; creux ternes, arêtes polies
            float gloss = (1 - sat2[i] * 1.3f) * .75f + .15f - Math.Abs(soft[i] - .45f) * .5f - .20f * Math.Abs(t[i]) + (wide[i] - soft[i]) * -.35f + grain[i] * .12f;
            int s = 18 + i * 4;
            o[s] = Unit(gloss, 12); o[s + 1] = Unit(gy * .5f + .5f, 0); o[s + 2] = Unit(gx * .5f + .5f, 0); o[s + 3] = Unit(.55f + .45f * high[i], 1);
        }
        return o;
    }

    static byte[] Half(byte[] tga)
    {
        int w = tga[12] | tga[13] << 8, h = tga[14] | tga[15] << 8, b = tga[16] / 8, hw = w / 2, hh = h / 2;
        byte[] o = new byte[18 + hw * hh * b]; Array.Copy(tga, o, 18);
        o[12] = (byte)hw; o[13] = (byte)(hw >> 8); o[14] = (byte)hh; o[15] = (byte)(hh >> 8);
        for (int y = 0; y < hh; y++) for (int x = 0; x < hw; x++) for (int c = 0; c < b; c++)
        {
            int s = 18 + (y * 2 * w + x * 2) * b + c;
            o[18 + (y * hw + x) * b + c] = (byte)((tga[s] + tga[s + b] + tga[s + w * b] + tga[s + w * b + b] + 2) / 4);
        }
        return o;
    }

    static byte Unit(float v, int least) { int i = (int)(v * 255 + .5f); return (byte)(i < least ? least : i > 255 ? 255 : i); }

    // flou gaussien qui se raccorde d'un bord à l'autre ; les grands rayons sont calculés sur une image réduite
    static float[] Blur(float[] a, int w, int h, float s)
    {
        if (s >= 2.4f && w >= 32 && h >= 32 && w % 2 == 0 && h % 2 == 0)
        {
            int hw = w / 2, hh = h / 2; float[] m = new float[hw * hh], o = new float[w * h];
            for (int y = 0; y < hh; y++) for (int x = 0; x < hw; x++) { int i = y * 2 * w + x * 2; m[y * hw + x] = (a[i] + a[i + 1] + a[i + w] + a[i + w + 1]) / 4; }
            m = Blur(m, hw, hh, s / 2);
            for (int y = 0; y < h; y++)
            {
                int y0 = y / 2, y1 = (y0 + ((y & 1) == 0 ? hh - 1 : 1)) % hh;
                for (int x = 0; x < w; x++)
                {
                    int x0 = x / 2, x1 = (x0 + ((x & 1) == 0 ? hw - 1 : 1)) % hw;
                    o[y * w + x] = .5625f * m[y0 * hw + x0] + .1875f * (m[y0 * hw + x1] + m[y1 * hw + x0]) + .0625f * m[y1 * hw + x1];
                }
            }
            return o;
        }
        int r = Math.Max(1, (int)Math.Ceiling(s * 2.7f)); float[] c = new float[r + 1]; float sum = 0;
        for (int i = 0; i <= r; i++) { c[i] = (float)Math.Exp(-i * i / (2 * s * s)); sum += i == 0 ? c[i] : 2 * c[i]; }
        for (int i = 0; i <= r; i++) c[i] /= sum;
        float[] p = new float[w * h], z = new float[w * h], line = new float[w + 2 * r];
        for (int y = 0; y < h; y++)
        {
            for (int x = -r; x < w + r; x++) line[x + r] = a[y * w + ((x % w) + w) % w];
            for (int x = 0; x < w; x++) { float v = line[x + r] * c[0]; for (int i = 1; i <= r; i++) v += (line[x + r - i] + line[x + r + i]) * c[i]; p[y * w + x] = v; }
        }
        for (int y = 0; y < h; y++)
        {
            int at = y * w;
            for (int i = 0; i <= r; i++)
            {
                int u = ((y - i) % h + h) % h * w, d = (y + i) % h * w; float q = i == 0 ? c[0] / 2 : c[i];
                for (int x = 0; x < w; x++) z[at + x] += (p[u + x] + p[d + x]) * q;
            }
        }
        return z;
    }

    static byte[] Compress(byte[] tga, bool relief, int least)
    {
        int w = tga[12] | tga[13] << 8, h = tga[14] | tga[15] << 8, bpp = tga[16] / 8;
        if (w < least || h < least) return null;
        // pixels R, G, B, A, première ligne en haut
        byte[] p = new byte[w * h * 4];
        for (int y = 0; y < h; y++) for (int x = 0, s = 18 + (h - 1 - y) * w * bpp, d = y * w * 4; x < w; x++, s += bpp, d += 4)
        {
            // les pentes vont en alpha et en vert, les composantes les mieux gardées ; brillance en rouge, hauteur en bleu
            if (relief) { p[d] = tga[s]; p[d + 1] = tga[s + 1]; p[d + 2] = tga[s + 3]; p[d + 3] = tga[s + 2]; }
            else { p[d] = tga[s + 2]; p[d + 1] = tga[s + 1]; p[d + 2] = tga[s]; }
        }
        int mips = 1, block = relief ? 16 : 8;
        while ((w >> mips) > 0 || (h >> mips) > 0) mips++;
        long size = 128;
        for (int m = 0; m < mips; m++) size += (long)((Math.Max(1, w >> m) + 3) / 4) * ((Math.Max(1, h >> m) + 3) / 4) * block;
        byte[] o = new byte[size];
        int[] head = { 0x20534444, 124, 0xA1007, h, w, ((w + 3) / 4) * ((h + 3) / 4) * block, 0, mips };
        for (int i = 0; i < head.Length; i++) Put(o, i * 4, head[i]);
        Put(o, 76, 32); Put(o, 80, 4); Put(o, 84, relief ? 0x35545844 : 0x31545844); Put(o, 108, 0x401008);
        int at = 128, cw = w, ch = h;
        float[] c = new float[48];
        for (int m = 0; m < mips; m++)
        {
            for (int y = 0; y < ch; y += 4) for (int x = 0; x < cw; x += 4)
            {
                if (relief) { AlphaBlock(p, cw, ch, x, y, o, at); at += 8; }
                ColorBlock(p, cw, ch, x, y, o, at, c); at += 8;
            }
            int nw = Math.Max(1, cw / 2), nh = Math.Max(1, ch / 2);
            byte[] q = new byte[nw * nh * 4];
            for (int y = 0; y < nh; y++) for (int x = 0; x < nw; x++)
            {
                int x1 = Math.Min(x * 2 + 1, cw - 1), y1 = Math.Min(y * 2 + 1, ch - 1), x0 = Math.Min(x * 2, cw - 1), y0 = Math.Min(y * 2, ch - 1);
                for (int k = 0; k < 4; k++) q[(y * nw + x) * 4 + k] = (byte)((p[(y0 * cw + x0) * 4 + k] + p[(y0 * cw + x1) * 4 + k] + p[(y1 * cw + x0) * 4 + k] + p[(y1 * cw + x1) * 4 + k] + 2) / 4);
            }
            p = q; cw = nw; ch = nh;
        }
        return o;
    }

    static void Put(byte[] o, int at, int v) { o[at] = (byte)v; o[at + 1] = (byte)(v >> 8); o[at + 2] = (byte)(v >> 16); o[at + 3] = (byte)(v >> 24); }

    static int Quantize(float r, float g, float b)
    {
        return Clamp(r * 31 / 255, 31) << 11 | Clamp(g * 63 / 255, 63) << 5 | Clamp(b * 31 / 255, 31);
    }
    static int Clamp(float v, int max) { int i = (int)(v + 0.5f); return i < 0 ? 0 : i > max ? max : i; }

    // choisit l'indice de chaque pixel ; rend l'erreur
    static float Match(float[] c, int c0, int c1, out uint bits)
    {
        float r0 = (c0 >> 11) * 255f / 31, g0 = (c0 >> 5 & 63) * 255f / 63, b0 = (c0 & 31) * 255f / 31;
        float dr = (c1 >> 11) * 255f / 31 - r0, dg = (c1 >> 5 & 63) * 255f / 63 - g0, db = (c1 & 31) * 255f / 31 - b0;
        float len = dr * dr + dg * dg + db * db, inv = len > 0 ? 3 / len : 0, err = 0;
        bits = 0;
        for (int i = 15; i >= 0; i--)
        {
            float r = c[i * 3] - r0, g = c[i * 3 + 1] - g0, b = c[i * 3 + 2] - b0;
            int k = Clamp((r * dr + g * dg + b * db) * inv, 3);
            float f = k / 3f; r -= f * dr; g -= f * dg; b -= f * db; err += r * r + g * g + b * b;
            bits = bits << 2 | (uint)(k == 0 ? 0 : k == 3 ? 1 : k + 1);
        }
        return err;
    }

    static void ColorBlock(byte[] p, int w, int h, int x, int y, byte[] o, int at, float[] c)
    {
        float mr = 0, mg = 0, mb = 0;
        for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++)
        {
            int s = (Math.Min(y + j, h - 1) * w + Math.Min(x + i, w - 1)) * 4, d = (j * 4 + i) * 3;
            mr += c[d] = p[s]; mg += c[d + 1] = p[s + 1]; mb += c[d + 2] = p[s + 2];
        }
        mr /= 16; mg /= 16; mb /= 16;
        float rr = 0, rg = 0, rb = 0, gg = 0, gb = 0, bb = 0;
        for (int i = 0; i < 48; i += 3)
        {
            float r = c[i] - mr, g = c[i + 1] - mg, b = c[i + 2] - mb;
            rr += r * r; rg += r * g; rb += r * b; gg += g * g; gb += g * b; bb += b * b;
        }
        // axe principal des couleurs du carré
        float ax = rr >= gg && rr >= bb ? rr : gg >= bb ? rg : rb, ay = rr >= gg && rr >= bb ? rg : gg >= bb ? gg : gb, az = rr >= gg && rr >= bb ? rb : gg >= bb ? gb : bb;
        for (int n = 0; n < 4; n++)
        {
            float X = ax * rr + ay * rg + az * rb, Y = ax * rg + ay * gg + az * gb, Z = ax * rb + ay * gb + az * bb;
            float l = Math.Max(Math.Abs(X), Math.Max(Math.Abs(Y), Math.Abs(Z)));
            if (l < 1e-6f) { ax = ay = az = 0; break; }
            ax = X / l; ay = Y / l; az = Z / l;
        }
        float q = ax * ax + ay * ay + az * az, lo = 0, hi = 0;
        if (q > 0) { q = 1 / (float)Math.Sqrt(q); ax *= q; ay *= q; az *= q; }
        for (int i = 0; i < 48; i += 3) { float v = (c[i] - mr) * ax + (c[i + 1] - mg) * ay + (c[i + 2] - mb) * az; if (v < lo) lo = v; if (v > hi) hi = v; }
        float cut = (hi - lo) / 32; lo += cut; hi -= cut;
        int c0 = Quantize(mr + ax * hi, mg + ay * hi, mb + az * hi), c1 = Quantize(mr + ax * lo, mg + ay * lo, mb + az * lo);
        uint bits, bits2; float err = Match(c, c0, c1, out bits);
        if (err > 60)
        {
            // moindres carrés : les deux couleurs extrêmes qui vont le mieux avec ces indices
            float aa = 0, ab = 0, b2 = 0, ur = 0, ug = 0, ub = 0, vr = 0, vg = 0, vb = 0;
            for (int i = 0; i < 16; i++)
            {
                int k = (int)(bits >> (i * 2) & 3); float v = k == 0 ? 0 : k == 1 ? 1 : (k - 1) / 3f, u = 1 - v;
                aa += u * u; ab += u * v; b2 += v * v;
                ur += u * c[i * 3]; ug += u * c[i * 3 + 1]; ub += u * c[i * 3 + 2]; vr += v * c[i * 3]; vg += v * c[i * 3 + 1]; vb += v * c[i * 3 + 2];
            }
            float det = aa * b2 - ab * ab;
            if (Math.Abs(det) > 1e-3f)
            {
                det = 1 / det;
                int d0 = Quantize((ur * b2 - vr * ab) * det, (ug * b2 - vg * ab) * det, (ub * b2 - vb * ab) * det), d1 = Quantize((vr * aa - ur * ab) * det, (vg * aa - ug * ab) * det, (vb * aa - ub * ab) * det);
                if (Match(c, d0, d1, out bits2) < err) { c0 = d0; c1 = d1; bits = bits2; }
            }
        }
        if (c0 < c1) { int z = c0; c0 = c1; c1 = z; bits ^= 0x55555555; }   // mode à quatre couleurs
        else if (c0 == c1) bits = 0;
        Put(o, at, c0 | c1 << 16); Put(o, at + 4, (int)bits);
    }

    static void AlphaBlock(byte[] p, int w, int h, int x, int y, byte[] o, int at)
    {
        int lo = 255, hi = 0;
        for (int i = 0; i < 16; i++) { int v = p[(Math.Min(y + i / 4, h - 1) * w + Math.Min(x + i % 4, w - 1)) * 4 + 3]; if (v < lo) lo = v; if (v > hi) hi = v; }
        o[at] = (byte)hi; o[at + 1] = (byte)lo;
        if (hi == lo) return;
        ulong bits = 0;
        for (int i = 15; i >= 0; i--)
        {
            int v = p[(Math.Min(y + i / 4, h - 1) * w + Math.Min(x + i % 4, w - 1)) * 4 + 3], k = ((hi - v) * 14 + (hi - lo)) / (2 * (hi - lo));
            bits = bits << 3 | (uint)(k == 0 ? 0 : k == 7 ? 1 : k + 1);
        }
        for (int i = 0; i < 6; i++) o[at + 2 + i] = (byte)(bits >> (i * 8));
    }
}
