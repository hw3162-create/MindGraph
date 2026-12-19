using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

// The only storage transport is a pair of anonymous pipes to our own child.
[ComVisible(true), ClassInterface(ClassInterfaceType.AutoDual)]
public sealed class JournalBridge : IDisposable {
    readonly string data;
    Process child;
    internal int Port;
    internal JournalBridge(string dataPath) { data = dataPath; }
    internal bool Running { get { return child != null && !child.HasExited; } }
    internal void Start() {
        if (Running) return;
        Dispose();
        var root = AppDomain.CurrentDomain.BaseDirectory;
        var info = new ProcessStartInfo(Path.Combine(root, "runtime", "node.exe"), "desktop-host.mjs");
        info.WorkingDirectory = root;
        info.UseShellExecute = false;
        info.CreateNoWindow = true;
        info.RedirectStandardInput = info.RedirectStandardOutput = true;
        info.EnvironmentVariables["MINDGRAPH_DATA"] = data;
        info.EnvironmentVariables["MINDGRAPH_PORT"] = Port.ToString();
        child = Process.Start(info);
        var url = new Uri(Line());
        if (url.Host != "127.0.0.1" || url.Scheme != "http" || (Port != 0 && Port != url.Port))
            throw new IOException("Invalid startup response");
        Port = url.Port;
    }
    string Line() {
        var task = child.StandardOutput.ReadLineAsync();
        if (!task.Wait(10000) || task.Result == null) {
            Dispose();
            throw new IOException("MindGraph 服务未响应");
        }
        return task.Result;
    }
    string Request(string op, string name, string value) {
        if (name.Length > 16 || !System.Text.RegularExpressions.Regex.IsMatch(name, @"\Amg[A-Za-z]+\z"))
            throw new ArgumentException();
        Start();
        child.StandardInput.WriteLine(op + ":" + name + ":" + Convert.ToBase64String(Encoding.UTF8.GetBytes(value)));
        string result = Line();
        if (result == "error") throw new IOException("无法写入数据目录");
        return result;
    }
    public string Read(string name) {
        var result = Request("read", name, "");
        if (!result.StartsWith("data:")) throw new IOException();
        return Encoding.UTF8.GetString(Convert.FromBase64String(result.Substring(5)));
    }
    public string Write(string name, string value, bool erase) {
        return Request(erase ? "erase" : "write", name, value);
    }
    public void ShowBackups() {
        var dir = Directory.CreateDirectory(Path.Combine(data, "Backups"));
        Process.Start("explorer.exe", "\"" + dir.FullName + "\"");
    }
    internal void SimulateStop() { child.Kill(); child.WaitForExit(3000); }
    void IDisposable.Dispose() { Dispose(); }
    internal void Dispose() {
        if (child == null) return;
        try {
            if (Running) {
                child.StandardInput.Close();
                if (!child.WaitForExit(1800)) child.Kill();
            }
        } catch (InvalidOperationException) {}
        child.Dispose();
        child = null;
    }
}

sealed class Launcher : Form {
    readonly WebView2 view = new WebView2();
    readonly NotifyIcon tray = new NotifyIcon();
    readonly System.Windows.Forms.Timer watch = new System.Windows.Forms.Timer { Interval = 1000 };
    readonly JournalBridge store;
    readonly EventWaitHandle show;
    readonly string root;
    readonly int test;
    bool ready, closing, allowClose;
    int retries;
    public int Result = 1;
    string Home { get { return "http://127.0.0.1:" + store.Port + "/"; } }

    Launcher(string path, EventWaitHandle signal, int pass) {
        root = path; show = signal; test = pass;
        store = new JournalBridge(Path.Combine(root,"Data"));
        Text = "MindGraph · 正在打开日记…";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        StartPosition = FormStartPosition.CenterScreen;
        ClientSize = new Size(1180, 800);
        MinimumSize = new Size(640, 480);
        BackColor = Color.FromArgb(246,245,241);
        if (test != 0) { Opacity = 0; ShowInTaskbar = false; }
        view.Dock = DockStyle.Fill;
        Controls.Add(view);
        tray.Icon = Icon; tray.Text = "MindGraph";
        tray.DoubleClick += delegate { Reveal(); };
        var menu = new ContextMenuStrip();
        menu.Items.Add("打开日记", null, delegate { Reveal(); });
        menu.Items.Add("保存并退出", null, delegate { Reveal(); Close(); });
        tray.ContextMenuStrip = menu;
        tray.Visible = test == 0;
        Resize += delegate { if (WindowState == FormWindowState.Minimized && test == 0) Hide(); };
        watch.Tick += delegate {
            if (show.WaitOne(0)) Reveal();
            if (!store.Running && retries < 3) {
                try { retries++; store.Start(); Text = "MindGraph"; }
                catch { Text = "MindGraph · 本地服务中断，请保留窗口并导出备份"; }
            }
        };
        Shown += Open;
        FormClosing += SaveBeforeExit;
        FormClosed += delegate { watch.Dispose(); tray.Dispose(); view.Dispose(); store.Dispose(); };
    }
    void Reveal() { Show(); if (WindowState == FormWindowState.Minimized) WindowState = FormWindowState.Normal; Activate(); }
    void Fail(Exception e) {
        if (test != 0) File.WriteAllText(Path.Combine(root,"failure.txt"),e.ToString());
        else MessageBox.Show("请完整解压程序，检查 Microsoft Edge WebView2 运行时和数据目录权限。\n原日记保留在 " + Path.Combine(root,"Data") + "\n" + e.Message,"MindGraph 无法打开");
        Result = 1; allowClose = true; Close();
    }
    async void Open(object sender, EventArgs e) {
        try {
            store.Start();
            var env = await CoreWebView2Environment.CreateAsync(null,Path.Combine(root,"WebView"));
            await view.EnsureCoreWebView2Async(env);
            var core = view.CoreWebView2;
            core.Settings.AreDevToolsEnabled = false;
            core.Settings.IsPasswordAutosaveEnabled = false;
            core.Settings.IsGeneralAutofillEnabled = false;
            core.Settings.AreDefaultContextMenusEnabled = false;
            core.Settings.AreBrowserAcceleratorKeysEnabled = false;
            core.NavigationStarting += (s,a) => { a.Cancel = a.Uri != Home || !store.Running; };
            core.FrameNavigationStarting += (s,a) => { a.Cancel = true; };
            core.NewWindowRequested += (s,a) => { a.Handled = true; };
            core.PermissionRequested += (s,a) => { a.State = CoreWebView2PermissionState.Deny; };
            core.AddHostObjectToScript("journal", store);
            await core.AddScriptToExecuteOnDocumentCreatedAsync("window.mindGraphDesktop = true;");
            core.WebMessageReceived += (s,a) => {
                if (a.Source != Home || !closing) return;
                closing = false;
                if (a.TryGetWebMessageAsString() == "saved") {
                    allowClose = true; Result = 0; Close();
                } else SaveError();
            };
            core.NavigationCompleted += async (s,a) => {
                try {
                    if (!a.IsSuccess || await core.ExecuteScriptAsync("!!window.journalReady") != "true")
                        throw new IOException("日记加载失败。可在 Data/Backups 查找备份。");
                    ready = true;
                    Text = "MindGraph";
                    watch.Start();
                    if (test != 0) await Test(core);
                } catch(Exception ex) { Fail(ex); }
            };
            core.Navigate(Home);
        } catch(Exception ex) { Fail(ex); }
    }
    async Task WaitFor(CoreWebView2 core, string check) {
        for (int attempt = 0; attempt < 100; attempt++) {
            if (await core.ExecuteScriptAsync(check) == "true") return;
            await Task.Delay(100);
        }
        throw new Exception("Desktop test timeout");
    }
    async Task Test(CoreWebView2 core) {
        if (test == 1) {
            store.SimulateStop();
            await Task.Delay(1700);
            if (!store.Running) throw new Exception("Reconnect failed");
            var ok = await core.ExecuteScriptAsync(@"(()=>{compose();document.querySelector('#focusWrite').click();
                const t=document.querySelector('#editor textarea'); t.value='虚构测试 · 风吹过树梢';
                t.dispatchEvent(new Event('input',{bubbles:true}));return dlg.classList.contains('writing')})()");
            if (ok != "true") throw new Exception("Editor failed");
        } else if (test == 2) {
            var ok = await core.ExecuteScriptAsync("storageKey==='mgMine' && data.drafts[0]?.body==='虚构测试 · 风吹过树梢'");
            if (ok != "true") throw new Exception("Reopening failed");
            await core.ExecuteScriptAsync(@"passwordPanel('store');
                document.querySelectorAll('form input[type=password]').forEach(el=>el.value='fictional-test-phrase');
                document.querySelector('form').requestSubmit()");
            await WaitFor(core,"!!session");
            await core.ExecuteScriptAsync(@"compose(); (()=>{const t=document.querySelector('#editor textarea');
                t.value='虚构的加密草稿';t.dispatchEvent(new Event('input',{bubbles:true}))})()");
        } else {
            await WaitFor(core,"!!document.querySelector('#sealed')");
            await core.ExecuteScriptAsync(@"document.querySelector('form input[type=password]').value='fictional-test-phrase';
                document.querySelector('form').requestSubmit()");
            await WaitFor(core,"!!session && data.drafts[0]?.body==='虚构的加密草稿'");
        }
        Close();
    }
    void SaveError() {
        if (test != 0) { Fail(new IOException("Save failed")); return; }
        Reveal();
        if (MessageBox.Show("尚未确认保存。建议取消退出并导出备份。仍要放弃未保存的改动并退出吗？","MindGraph", MessageBoxButtons.YesNo,MessageBoxIcon.Warning,MessageBoxDefaultButton.Button2) == DialogResult.Yes) {
            allowClose = true; Close();
        } else view.ExecuteScriptAsync("document.body.inert=false");
    }
    async void SaveBeforeExit(object sender,FormClosingEventArgs e) {
        if (allowClose || !ready) return;
        e.Cancel = true;
        if (closing) return;
        closing = true;
        try {
            await view.ExecuteScriptAsync("window.finishJournal()");
            await Task.Delay(15000);
        } catch {}
        if (closing && !IsDisposed) { closing = false; SaveError(); }
    }
    [STAThread]
    static int Main(string[] args) {
        Application.EnableVisualStyles();
        bool test = Array.IndexOf(args,"--self-test") >= 0;
        string path = test ? Path.Combine(Path.GetTempPath(),"MindGraph-test-"+Guid.NewGuid().ToString("N")) :
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"MindGraph");
        bool first;
        using (var signal = new EventWaitHandle(false,EventResetMode.AutoReset,test ? null : @"Local\MindGraph.Show.1",out first)) {
            if (!first) { signal.Set(); return 0; }
            try {
                Directory.CreateDirectory(path);
                for (int i = test ? 1 : 0; i <= (test ? 3 : 0); i++) {
                    using (var app = new Launcher(path, signal, i)) {
                        Application.Run(app);
                        if (app.Result != 0) return app.Result;
                    }
                }
                return 0;
            } catch(Exception ex) {
                if (!test) MessageBox.Show("请完整解压 MindGraph 后重试。\n" + ex.Message);
                else File.WriteAllText(Path.Combine(path,"failure.txt"),ex.ToString());
                return 1;
            }
        }
    }
}
