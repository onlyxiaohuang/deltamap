using System;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Reflection;

[assembly: AssemblyTitle("DeltaMap")]
[assembly: AssemblyProduct("DeltaMap 战术地图")]
[assembly: AssemblyDescription("轻量化三角洲全面战场地图编辑工具")]
[assembly: AssemblyCompany("JDI")]
[assembly: AssemblyVersion("1.9.0.0")]
[assembly: AssemblyFileVersion("1.9.0.0")]

internal static class Program
{
    [STAThread]
    private static void Main()
    {
        try
        {
            Assembly assembly = Assembly.GetExecutingAssembly();
            string root = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "DeltaMap", "app");
            string version = assembly.ManifestModule.ModuleVersionId.ToString("N");
            string marker = Path.Combine(root, ".version");

            if (!File.Exists(marker) || File.ReadAllText(marker) != version || !RuntimeComplete(root))
            {
                if (Directory.Exists(root)) Directory.Delete(root, true);
                Directory.CreateDirectory(root);
                string package = Path.Combine(Path.GetTempPath(), "DeltaMap-" + version + ".zip");
                using (Stream input = assembly.GetManifestResourceStream("DeltaMap.package.zip"))
                {
                    if (input == null) throw new InvalidOperationException("EXE 中缺少地图资源包。");
                    using (FileStream output = File.Create(package)) input.CopyTo(output);
                }
                ZipFile.ExtractToDirectory(package, root);
                File.Delete(package);
                if (!RuntimeComplete(root)) throw new InvalidOperationException("地图资源解包不完整，请重新启动以从 EXE 修复内置资源。");
                File.WriteAllText(marker, version);
            }

            string index = Path.Combine(root, "index.html");
            string edge86 = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), "Microsoft", "Edge", "Application", "msedge.exe");
            string edge64 = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "Microsoft", "Edge", "Application", "msedge.exe");
            string edge = File.Exists(edge86) ? edge86 : edge64;

            if (File.Exists(edge))
            {
                string url = new Uri(index).AbsoluteUri;
                Process.Start(new ProcessStartInfo(edge, "--app=\"" + url + "\" --allow-file-access-from-files --start-maximized") { UseShellExecute = true });
            }
            else
            {
                Process.Start(new ProcessStartInfo(index) { UseShellExecute = true });
            }
        }
        catch (Exception error)
        {
            System.Windows.Forms.MessageBox.Show(error.Message, "DeltaMap 启动失败", System.Windows.Forms.MessageBoxButtons.OK, System.Windows.Forms.MessageBoxIcon.Error);
        }
    }

    private static bool RuntimeComplete(string root)
    {
        string[] required =
        {
            "index.html",
            "app.js",
            Path.Combine("assets", "data", "map_mgjcq.js"),
            Path.Combine("assets", "data", "map_tjg.js"),
            Path.Combine("assets", "maps", "map_hdz", "4_0_1.jpg"),
            "vehicle-data.js",
            "tactics.js",
            "battle-panel.js",
            "battle-tables.js",
            "battle-panel.css",
            "field-scenes.js",
            "squads.js",
            "squads.css",
            "armory.js",
            "armory.css",
            "patch-watch.js",
            "patch-watch.css",
            "workbench.js",
            "workbench.css",
            "range.html",
            "assets/data/scenes.js",
            "assets/data/structures.js",
            "assets/data/atlas-extension.js",
            "assets/structures.js",
            "assets/prep.js",
            "assets/prep.css",
            "assets/veto.js",
            "assets/veto.css",
            "assets/structures.css",
            "assets/data/armory-data.js",
            "assets/data/patches.js",
            Path.Combine("assets", "interiors", "jq-a-section.webp"),
            Path.Combine("assets", "interiors", "jq-a-rise-section.webp"),
            Path.Combine("assets", "interiors", "jq-b1-section.webp"),
            Path.Combine("assets", "interiors", "jq-b2-section.webp"),
            Path.Combine("assets", "interiors", "jq-b2-high-section.webp"),
            Path.Combine("assets", "interiors", "jq-c1-section.webp"),
            Path.Combine("assets", "interiors", "jq-c1-up-section.webp"),
            Path.Combine("assets", "interiors", "jq-c2-section.webp"),
            Path.Combine("assets", "interiors", "jq-c2-high-section.webp"),
            Path.Combine("assets", "interiors", "qhz-a-section.webp"),
            Path.Combine("assets", "interiors", "qhz-b1-section.webp"),
            Path.Combine("assets", "interiors", "qhz-b1-top-section.webp"),
            Path.Combine("assets", "interiors", "qhz-b2-section.webp"),
            Path.Combine("assets", "interiors", "qhz-b2-top-section.webp"),
            Path.Combine("assets", "interiors", "qhz-c-section.webp"),
            Path.Combine("assets", "interiors", "qhz-d1-section.webp"),
            Path.Combine("assets", "interiors", "qhz-d2-section.webp"),
            Path.Combine("assets", "interiors", "qhz-e-section.webp"),
            Path.Combine("assets", "interiors", "qhz-e-upper-section.webp"),
            Path.Combine("assets", "interiors", "dc-a-section.webp"),
            Path.Combine("assets", "interiors", "dc-b1-section.webp"),
            Path.Combine("assets", "interiors", "dc-b1-top-section.webp"),
            Path.Combine("assets", "interiors", "dc-b2-section.webp"),
            Path.Combine("assets", "interiors", "dc-c1-section.webp"),
            Path.Combine("assets", "interiors", "dc-c1-high-section.webp"),
            Path.Combine("assets", "interiors", "dc-c2-section.webp"),
            Path.Combine("assets", "interiors", "dc-c2-top-section.webp"),
            Path.Combine("assets", "interiors", "pc-a-section.webp"),
            Path.Combine("assets", "interiors", "pc-a-high-section.webp"),
            Path.Combine("assets", "interiors", "pc-b1-section.webp"),
            Path.Combine("assets", "interiors", "pc-b2-section.webp"),
            Path.Combine("assets", "interiors", "pc-b2-top-section.webp"),
            Path.Combine("assets", "interiors", "pc-d-section.webp"),
            Path.Combine("assets", "interiors", "ljd-a-section.webp"),
            Path.Combine("assets", "interiors", "ljd-b1-section.webp"),
            Path.Combine("assets", "interiors", "ljd-b1-high-section.webp"),
            Path.Combine("assets", "interiors", "ljd-c1-after-section.webp"),
            Path.Combine("assets", "interiors", "dg-a-section.webp"),
            Path.Combine("assets", "interiors", "dg-b1-section.webp"),
            Path.Combine("assets", "interiors", "dg-b1-high-section.webp"),
            Path.Combine("assets", "interiors", "dg-d1-section.webp"),
            Path.Combine("assets", "interiors", "dg-d1-high-section.webp"),
            Path.Combine("assets", "interiors", "dg-d2-section.webp"),
            Path.Combine("assets", "interiors", "mgjcq-a-section.webp"),
            Path.Combine("assets", "interiors", "mgjcq-b1-section.webp"),
            Path.Combine("assets", "interiors", "mgjcq-b1-top-section.webp"),
            Path.Combine("assets", "interiors", "mgjcq-b2-section.webp"),
            Path.Combine("assets", "interiors", "mgjcq-b2-high-section.webp"),
            Path.Combine("assets", "interiors", "mgjcq-b3-section.webp"),
            Path.Combine("assets", "interiors", "mgjcq-c1-base-section.webp"),
            Path.Combine("assets", "interiors", "mgjcq-c1-section.webp"),
            Path.Combine("assets", "interiors", "mgjcq-c2-section.webp"),
            Path.Combine("assets", "interiors", "gc-a-section.webp"),
            Path.Combine("assets", "interiors", "gc-b1-section.webp"),
            Path.Combine("assets", "interiors", "gc-b1-low-section.webp"),
            Path.Combine("assets", "interiors", "gc-b2-section.webp"),
            Path.Combine("assets", "interiors", "gc-c-section.webp"),
            Path.Combine("assets", "interiors", "df-a-section.webp"),
            Path.Combine("assets", "interiors", "df-b1-section.webp"),
            Path.Combine("assets", "interiors", "df-b2-section.webp"),
            Path.Combine("assets", "interiors", "df-c1-section.webp"),
            Path.Combine("assets", "interiors", "df-c1-loop-section.webp"),
            Path.Combine("assets", "interiors", "df-c2-section.webp"),
            Path.Combine("assets", "interiors", "df-c2-upper-section.webp"),
            Path.Combine("assets", "interiors", "wmsyh-a-section.webp"),
            Path.Combine("assets", "interiors", "wmsyh-b1-section.webp"),
            Path.Combine("assets", "interiors", "wmsyh-b2-section.webp"),
            Path.Combine("assets", "interiors", "wmsyh-c-section.webp"),
            Path.Combine("assets", "interiors", "wmsyh-c-high-section.webp"),
            Path.Combine("assets", "interiors", "wmsyh-d1-section.webp"),
            Path.Combine("assets", "interiors", "wmsyh-d1-foundation-section.webp"),
            Path.Combine("assets", "interiors", "wmsyh-d1-crater-section.webp"),
            Path.Combine("assets", "interiors", "wmsyh-d2-section.webp"),
            Path.Combine("assets", "interiors", "wmsyh-crater-section.webp"),
            Path.Combine("assets", "interiors", "jzt-d1-section.webp"),
            Path.Combine("assets", "interiors", "jzt-d1-rim-section.webp"),
            Path.Combine("assets", "interiors", "jzt-d2-section.webp"),
            Path.Combine("assets", "interiors", "tjg-c3-193-section.webp"),
            Path.Combine("assets", "interiors", "tjg-c3-205-section.webp"),
            Path.Combine("assets", "interiors", "tjg-c3-212-section.webp"),
            Path.Combine("assets", "interiors", "tjg-c3-217-section.webp"),
            Path.Combine("assets", "interiors", "yz-a-sub-section.webp"),
            Path.Combine("assets", "interiors", "yz-a-section.webp"),
            Path.Combine("assets", "interiors", "yz-garage-section.webp"),
            Path.Combine("assets", "interiors", "yz-b-before-section.webp"),
            Path.Combine("assets", "interiors", "yz-b-after-section.webp"),
            Path.Combine("assets", "interiors", "yz-c1-section.webp"),
            Path.Combine("assets", "interiors", "yz-c2-section.webp"),
            Path.Combine("assets", "interiors", "yz-d1-section.webp"),
            Path.Combine("assets", "interiors", "yz-d2-section.webp"),
            Path.Combine("assets", "interiors", "hdz-a-section.webp"),
            Path.Combine("assets", "interiors", "hdz-b-section.webp"),
            Path.Combine("assets", "interiors", "hdz-c-section.webp"),
            Path.Combine("assets", "interiors", "hdz-e1-section.webp"),
            Path.Combine("assets", "interiors", "hdz-e2-section.webp"),
            Path.Combine("assets", "interiors", "hdz-e1-high-section.webp"),
            Path.Combine("assets", "interiors", "dsc-a-section.webp"),
            Path.Combine("assets", "interiors", "dsc-a-high-section.webp"),
            Path.Combine("assets", "interiors", "dsc-b-low-section.webp"),
            Path.Combine("assets", "interiors", "dsc-b-main-section.webp"),
            Path.Combine("assets", "interiors", "dsc-b-roof-section.webp"),
            Path.Combine("assets", "interiors", "dsc-c2-section.webp"),
            Path.Combine("assets", "interiors", "dsc-c1-section.webp"),
            Path.Combine("assets", "interiors", "dsc-c1-high-section.webp"),
            Path.Combine("assets", "interiors", "dsc-stands-section.webp"),
            Path.Combine("assets", "interiors", "dsc-arena-before-section.webp"),
            Path.Combine("assets", "interiors", "dsc-arena-after-section.webp"),
            Path.Combine("assets", "interiors", "dsc-sub-section.webp"),
            Path.Combine("assets", "interiors", "ascent-c-section.webp"),
            Path.Combine("assets", "interiors", "ascent-d2-section.webp"),
            Path.Combine("assets", "interiors", "brokentrack-b-under-bridge.webp"),
            Path.Combine("assets", "interiors", "brokentrack-c1-ground.webp"),
            Path.Combine("assets", "interiors", "brokentrack-c1-high-walkway.webp"),
            Path.Combine("assets", "interiors", "brokentrack-c1-level2.webp"),
            Path.Combine("assets", "interiors", "brokentrack-c2-ground.webp"),
            Path.Combine("assets", "interiors", "brokentrack-c2-upper.webp"),
            Path.Combine("assets", "interiors", "flashpoint-a-hotel.webp"),
            Path.Combine("assets", "interiors", "flashpoint-b2.webp"),
            Path.Combine("assets", "interiors", "flashpoint-c1.webp"),
            Path.Combine("assets", "interiors", "flashpoint-c12-level2.webp"),
            Path.Combine("assets", "interiors", "flashpoint-c2.webp"),
            Path.Combine("assets", "interiors", "stormeye-c-driveway-water.webp"),
            Path.Combine("assets", "interiors", "stormeye-d1-d2.webp"),
            Path.Combine("assets", "interiors", "stormeye-d1-upper.webp"),
            Path.Combine("assets", "interiors", "stormeye-d2-underpass.webp"),
            "marker-tools.css",
            Path.Combine("assets", "data", "king-maps.js"),
            Path.Combine("assets", "data", "attack-reference.js"),
            Path.Combine("assets", "icons", "deploy_f45azdj.png"),
            Path.Combine("assets", "icons", "q_hsp.png"),
            Path.Combine("assets", "icons", "q_qxtk.png"),
            Path.Combine("assets", "icons", "q_lqqdxc.png"),
            Path.Combine("assets", "maps", "map_pc", "4_0_0.jpg")
        };
        foreach (string relative in required)
        {
            string path = Path.Combine(root, relative);
            if (!File.Exists(path) || new FileInfo(path).Length == 0) return false;
        }

        foreach (string folder in new[] { "map_mgjcq", "map_tjg" })
        for (int x = 0; x < 16; x++)
        for (int y = 0; y < 16; y++)
        {
            string tile = Path.Combine(root, "assets", "maps", folder, "4_" + x + "_" + y + ".jpg");
            if (!File.Exists(tile) || new FileInfo(tile).Length == 0) return false;
        }
        return true;
    }
}
