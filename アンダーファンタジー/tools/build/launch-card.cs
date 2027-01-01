// The single-file launcher unpacks Electron before Chromium can draw its
// first frame. Show the game's own title artwork during that interval.
using System;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Drawing.Text;
using System.IO;
using System.IO.Compression;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;

internal sealed class LaunchCard : Form
{
    private const int W = 640, H = 360;
    private readonly Bitmap picture;
    private readonly Stopwatch clock = Stopwatch.StartNew();

    private LaunchCard(Bitmap backdrop)
    {
        picture = backdrop;
        FormBorderStyle = FormBorderStyle.None;
        AutoScaleMode = AutoScaleMode.None;
        StartPosition = FormStartPosition.CenterScreen;
        Text = GameInfo.Product;
        ShowInTaskbar = false;
        ClientSize = new Size(W, H);
        DoubleBuffered = true;
    }

    protected override bool ShowWithoutActivation { get { return true; } }

    protected override void Dispose(bool disposing)
    {
        if (disposing && picture != null) picture.Dispose();
        base.Dispose(disposing);
    }

    private static MemoryStream Artwork(ZipArchive zip)
    {
        var entry = zip.GetEntry(GameInfo.Product + "/resources/app/assets/images/title.png");
        if (entry == null) throw new FileNotFoundException("Title image");
        var s = new MemoryStream();
        using (var input = entry.Open()) input.CopyTo(s);
        s.Position = 0;
        return s;
    }

    private static Bitmap Background(ZipArchive zip)
    {
        var image = new Bitmap(W, H, PixelFormat.Format32bppPArgb);
        using (var s = Artwork(zip))
        using (var source = Image.FromStream(s))
        using (var g = Graphics.FromImage(image))
        {
            g.InterpolationMode = InterpolationMode.HighQualityBicubic;
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.TextRenderingHint = TextRenderingHint.AntiAliasGridFit;
            g.DrawImage(source, 0, 0, W, H);
            var white = Color.FromArgb(245, 252, 255);
            using (var veil = new LinearGradientBrush(new Rectangle(0, 0, 410, H),
                Color.FromArgb(224, white), Color.FromArgb(0, white), 0f))
                g.FillRectangle(veil, 0, 0, 409, H);
            using (var edge = new Pen(Color.FromArgb(255, 241, 197), 3))
                g.DrawRectangle(edge, 1, 1, W-3, H-3);
            using (var gold = new SolidBrush(Color.FromArgb(238, 163, 55)))
            using (var violet = new SolidBrush(Color.FromArgb(59, 47, 113)))
            using (var teal = new SolidBrush(Color.FromArgb(22, 116, 128)))
            using (var title = new Font("Meiryo UI", 46, FontStyle.Bold, GraphicsUnit.Pixel))
            using (var roman = new Font("Georgia", 16, FontStyle.Bold, GraphicsUnit.Pixel))
            using (var note = new Font("Yu Gothic UI", 16, FontStyle.Bold, GraphicsUnit.Pixel))
            {
                for (int i = 0; i < 2; i++)
                {
                    string part = i == 0 ? "アンダー" : "ファンタジー";
                    int x = i == 0 ? 62 : 28, y = 75+i*53;
                    g.DrawString(part, title, gold, x, y+4);
                    g.DrawString(part, title, Brushes.White, x, y+2);
                    g.DrawString(part, title, violet, x, y);
                }
                g.DrawString("U N D E R   F A N T A S Y", roman, teal, 47, 193);
                g.FillRectangle(gold, 111, 231, 72, 2);
                g.DrawString("ランタンに灯をともしています", note, Brushes.White, 55, 254);
                g.DrawString("ランタンに灯をともしています", note, violet, 55, 253);
            }
        }
        return image;
    }

    private static void PaintCard(Graphics g, Bitmap image, double age)
    {
        g.DrawImageUnscaled(image, 0, 0);
        g.SmoothingMode = SmoothingMode.AntiAlias;
        using (var amber = new SolidBrush(Color.FromArgb(255, 180, 46)))
        using (var mint = new SolidBrush(Color.FromArgb(23, 162, 166)))
        {
            for (int i = 0; i < 3; i++)
            {
                float bob = (float)Math.Max(0, Math.Sin(age*5-i*0.93));
                float x = 125+i*22, y = 302-8*bob, r = 4+2*bob;
                g.FillEllipse(Brushes.White, x-r-1, y-r-1, 2*r+2, 2*r+2);
                g.FillEllipse(i == 1 ? amber : mint, x-r, y-r, 2*r, 2*r);
            }
        }
    }

    protected override void OnPaint(PaintEventArgs e)
    {
        PaintCard(e.Graphics, picture, clock.Elapsed.TotalSeconds);
    }

    private void Pump()
    {
        if (!IsDisposed)
        {
            Invalidate(new Rectangle(110, 279, 80, 40));
            Application.DoEvents();
        }
        Thread.Sleep(35);
    }

    public static LaunchCard Prepare(ZipArchive archive, bool test, bool snapshot)
    {
        if (test && !snapshot) return null;
        try
        {
            var backdrop = Background(archive);
            if (test)
            {
                using (var result = new Bitmap(W, H))
                {
                    using (var g = Graphics.FromImage(result)) PaintCard(g, backdrop, .47);
                    string folder = Path.Combine(Environment.CurrentDirectory, ".check");
                    Directory.CreateDirectory(folder);
                    result.Save(Path.Combine(folder, "launch.png"), ImageFormat.Png);
                }
                return new LaunchCard(backdrop);
            }
            var form = new LaunchCard(backdrop);
            form.Show();
            form.Update();
            return form;
        }
        catch (Exception)
        {
            if (test) throw;
            // An unavailable desktop or font must not prevent game startup.
            return null;
        }
    }

    public void Unpack(ZipArchive archive, string folder)
    {
        var work = Task.Run(() => archive.ExtractToDirectory(folder));
        try { while (!work.IsCompleted) Pump(); }
        finally { work.GetAwaiter().GetResult(); }
    }

    public void UntilVisible(Process process)
    {
        var watch = Stopwatch.StartNew();
        try
        {
            while (!IsDisposed && !process.HasExited && watch.ElapsedMilliseconds < 7000)
            {
                process.Refresh();
                if (process.MainWindowHandle != IntPtr.Zero) break;
                Pump();
            }
        }
        catch (InvalidOperationException) { } // The child may already have exited.
        catch (System.ComponentModel.Win32Exception) { }
    }
}
