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
            for (int i = 1; i < parts.Length; i++)
            {
                string path = Path.GetFullPath(Path.Combine(root, parts[i] + ".tga"));
                if (!path.StartsWith(root, StringComparison.OrdinalIgnoreCase)) throw new InvalidDataException("Chemin refusé : " + parts[i]);
                Directory.CreateDirectory(Path.GetDirectoryName(path));
                File.WriteAllBytes(path, tga);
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
