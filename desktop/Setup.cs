using System;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Windows.Forms;
using System.Diagnostics;

class Setup {
    [STAThread]
    static int Main(string[] args) {
        bool quiet = Array.IndexOf(args,"--quiet") >= 0;
        try {
            string root = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Programs","MindGraph");
            string desktop = Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
            string link = Path.Combine(desktop,"MindGraph.lnk");
            if (!quiet && MessageBox.Show("将 MindGraph 安装到当前用户的应用目录，并创建桌面快捷方式？\n日记单独保存在本机，不会自动读取浏览器记录。","MindGraph",MessageBoxButtons.OKCancel) != DialogResult.OK) return 0;
            dynamic shell = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
            dynamic shortcut = shell.CreateShortcut(link);
            if (File.Exists(link) && !((string)shortcut.TargetPath).StartsWith(root + "\\",StringComparison.OrdinalIgnoreCase))
                throw new IOException("已有同名快捷方式，请先重命名。");
            string dest = Path.Combine(root,Assembly.GetExecutingAssembly().GetName().Version.ToString()+"-"+Guid.NewGuid().ToString("N").Substring(0,8));
            Directory.CreateDirectory(dest);
            using (var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream("app.zip"))
            using (var zip = new ZipArchive(stream,ZipArchiveMode.Read)) {
                zip.ExtractToDirectory(dest);
            }
            string app = Path.Combine(dest,"MindGraph.exe");
            if (!File.Exists(app)) throw new IOException("安装包不完整");
            shortcut.TargetPath = app;
            shortcut.WorkingDirectory = dest;
            shortcut.Arguments = "";
            shortcut.IconLocation = app+",0";
            shortcut.Description = "MindGraph · 个人日记";
            shortcut.Save();
            if (!quiet) Process.Start(app);
            return 0;
        } catch(Exception e) {
            if (!quiet) MessageBox.Show(e.Message,"安装失败");
            return 1;
        }
    }
}
