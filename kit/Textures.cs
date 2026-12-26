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
        // les images peuvent être réparties dans images, images-1, images-2...
        Dictionary<string, string> images = new Dictionary<string, string>();
        foreach (string dir in Directory.GetDirectories(pack, "images*"))
            foreach (string f in Directory.GetFiles(dir)) images[Path.GetFileName(f)] = f;
        Parallel.ForEach(lines, new ParallelOptions { MaxDegreeOfParallelism = Math.Max(1, Environment.ProcessorCount / 2) }, line =>
        {
            string[] parts = line.Split('|');
            if (parts.Length < 2) return;
            byte[] tga = ToTga(images[parts[0]]);
            byte[] material = tga[16] == 24 ? Brighten(tga) : tga;   // 24 bits : image opaque
            for (int i = 1; i < parts.Length; i++)
            {
                string path = Path.GetFullPath(Path.Combine(root, parts[i] + ".tga"));
                if (!path.StartsWith(root, StringComparison.OrdinalIgnoreCase)) throw new InvalidDataException("Chemin refusé : " + parts[i]);
                Directory.CreateDirectory(Path.GetDirectoryName(path));
                File.WriteAllBytes(path, parts[i].StartsWith("ns/materials/") ? material : tga);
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
}
