// Standalone Windows entry point. The payload is the regular, verified
// game ZIP. User settings remain in Electron's normal per-user profile.
using System;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Reflection;
using System.Threading;
using System.Windows.Forms;

[assembly: AssemblyTitle(GameInfo.Product)]
[assembly: AssemblyProduct(GameInfo.Product)]

internal static class Portable
{
    private static readonly string[] Options = {
        "--fullscreen", "--demo", "--verify", "--systems", "--quick", "--sizes",
        "--bench", "--live", "--compare", "--sound", "--software", "--hidpi", "--visible", "--listen", "--screens",
        "--write-probe", "--read-probe", "--tour", "--photo", "--ui", "--cold", "--all", "--fast"
    };

    [STAThread]
    private static int Main(string[] args)
    {
        var test = args.Contains("--verify") || args.Contains("--bench");
        string folder = null;
        LaunchCard card = null;
        try
        {
            // Each launch owns a fresh directory, even for concurrent launches.
            var temp = Path.GetFullPath(Path.GetTempPath());
            var path = Path.Combine(temp, GameInfo.Product + "-" + Guid.NewGuid().ToString("N"));
            if (Directory.Exists(path)) throw new IOException("Temporary folder already exists.");
            Directory.CreateDirectory(path);
            folder = path;
            using (var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream("Game.zip"))
            using (var zip = new ZipArchive(stream, ZipArchiveMode.Read))
            {
                card = LaunchCard.Prepare(zip, test, args.Contains("--launch-card"));
                if (card == null) zip.ExtractToDirectory(folder);
                else card.Unpack(zip, folder);
            }

            var game = Path.Combine(folder, GameInfo.Product);
            var info = new ProcessStartInfo {
                FileName = Path.Combine(game, GameInfo.Product + ".exe"),
                Arguments = string.Join(" ", args.Where(arg => Options.Contains(arg))),
                WorkingDirectory = test ? Environment.CurrentDirectory : game,
                UseShellExecute = false
            };
            info.EnvironmentVariables.Remove("ELECTRON_RUN_AS_NODE");
            info.EnvironmentVariables["GAME_LAUNCHER"] = Assembly.GetExecutingAssembly().Location;
            using (var process = Process.Start(info))
            {
                if (card != null)
                {
                    if (!test) card.UntilVisible(process);
                    card.Dispose();
                    card = null;
                }
                process.WaitForExit();
                return process.ExitCode;
            }
        }
        catch (Exception error)
        {
            if (test) Console.Error.WriteLine(error);
            else MessageBox.Show(GameInfo.Product + " を起動できませんでした。\n" + error.Message,
                GameInfo.Product, MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 1;
        }
        finally
        {
            if (card != null) card.Dispose();
            if (folder != null) RemoveTemporaryFiles(folder);
        }
    }

    private static void RemoveTemporaryFiles(string folder)
    {
        // GPU processes may still hold a DLL for a moment after Electron exits.
        var temp = new DirectoryInfo(Path.GetTempPath());
        var dir = new DirectoryInfo(folder);
        if (!String.Equals(dir.Parent.FullName.TrimEnd('\\'), temp.FullName.TrimEnd('\\'),
                           StringComparison.OrdinalIgnoreCase) ||
                !dir.Name.StartsWith(GameInfo.Product + "-", StringComparison.Ordinal)) return;
        for (int attempt = 0; attempt < 10; ++attempt)
        {
            try
            {
                dir.Refresh();
                if (!dir.Exists || (dir.Attributes & FileAttributes.ReparsePoint) != 0) return;
                dir.Delete(true);
                return;
            }
            catch (IOException) { }
            catch (UnauthorizedAccessException) { }
            Thread.Sleep(150);
        }
    }
}
