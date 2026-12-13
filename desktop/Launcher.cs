using System;
using System.Diagnostics;
using System.IO;
class Launcher {
  static int Main() {
    var root=AppDomain.CurrentDomain.BaseDirectory;
    try {
      var info=new ProcessStartInfo(Path.Combine(root,"runtime","node.exe"),"start-desktop.mjs");
      info.WorkingDirectory=root;
      info.UseShellExecute=false;
      using (var proc=Process.Start(info)) {
        proc.WaitForExit();
        if(proc.ExitCode==0)return 0;
      }
    } catch(Exception ex){Console.Error.WriteLine(ex.Message);}
    Console.Error.WriteLine("Could not open MindGraph. Extract the entire folder. Press Enter to close.");
    Console.ReadLine();return 1;
  }
}
