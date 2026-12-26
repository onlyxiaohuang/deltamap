using System;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Reflection;

[assembly: AssemblyTitle("DeltaMap")]
[assembly: AssemblyProduct("DeltaMap 战术地图")]
[assembly: AssemblyDescription("轻量化三角洲全面战场地图编辑工具")]
[assembly: AssemblyCompany("JDI")]
[assembly: AssemblyVersion("1.14.0.0")]
[assembly: AssemblyFileVersion("1.14.0.0")]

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
            EnsureRuntime(assembly, root, version);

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

    // Keep the original application URL and local storage. Concurrent launches
    // must not publish a completion marker while another writer is still active.
    private static void EnsureRuntime(Assembly assembly, string root, string version)
    {
        using (var gate = new System.Threading.Mutex(false, @"Local\DeltaMap.RuntimeSetup"))
        {
            try { gate.WaitOne(); }
            catch (System.Threading.AbandonedMutexException) { }
            try
            {
                string marker = Path.Combine(root, ".version");
                bool current = File.Exists(marker) && File.ReadAllText(marker) == version;
                using (Stream input = assembly.GetManifestResourceStream("DeltaMap.package.zip"))
                {
                    if (input == null) throw new InvalidOperationException("EXE 中缺少地图资源包。");
                    using (var zip = new ZipArchive(input, ZipArchiveMode.Read))
                    {
                        if (current && RuntimeComplete(root, zip)) return;
                        Directory.CreateDirectory(root);
                        // A previous version must not use a partially refreshed folder.
                        if (!current && File.Exists(marker)) File.Delete(marker);
                        ExtractPackage(zip, root, current);
                        if (!RuntimeComplete(root, zip)) throw new InvalidOperationException("内置资源解包不完整，请检查磁盘空间或文件占用后重试。");
                    }
                }
                File.WriteAllText(marker, version);
            }
            finally { gate.ReleaseMutex(); }
        }
    }

    // During an upgrade a different image may have exactly the old length.
    // Reuse only identical image bytes. Other assets always follow the new release.
    private static bool SameImage(ZipArchiveEntry entry, string path, byte[] packed, byte[] cached)
    {
        using (Stream source = entry.Open())
        using (Stream local = File.OpenRead(path))
        {
            int n;
            while ((n = source.Read(packed, 0, packed.Length)) > 0)
            {
                int offset = 0;
                while (offset < n)
                {
                    int count = local.Read(cached, offset, n - offset);
                    if (count == 0) return false;
                    offset += count;
                }
                for (int j = 0; j < n; j++)
                    if (packed[j] != cached[j]) return false;
            }
            return local.Position == entry.Length && local.Position == local.Length;
        }
    }

    private static void ExtractPackage(ZipArchive zip, string root, bool repair)
    {
        string prefix = Path.GetFullPath(root).TrimEnd(Path.DirectorySeparatorChar) + Path.DirectorySeparatorChar;
        var folders = new System.Collections.Generic.HashSet<string>(StringComparer.OrdinalIgnoreCase);
        byte[] buffer = new byte[65536];
        byte[] cached = repair ? null : new byte[buffer.Length];
        foreach (ZipArchiveEntry entry in zip.Entries)
        {
            if (entry.Name.Length == 0) continue;
            string target = Path.GetFullPath(Path.Combine(prefix, entry.FullName));
            if (!target.StartsWith(prefix, StringComparison.OrdinalIgnoreCase))
                throw new InvalidDataException("内置资源路径无效。");
            var file = new FileInfo(target);
            if (file.Exists && file.Length == entry.Length)
            {
                if (repair) continue;
                if ((entry.FullName.StartsWith("assets/maps/", StringComparison.Ordinal) ||
                     entry.FullName.StartsWith("assets/interiors/", StringComparison.Ordinal)) &&
                    SameImage(entry, target, buffer, cached)) continue;
            }
            string folder = file.DirectoryName;
            if (folders.Add(folder)) Directory.CreateDirectory(folder);
            // Write new files directly. Repairs and upgrades replace each existing
            // file only when the whole entry has been written successfully.
            string part = file.Exists || repair ? target + ".partial" : target;
            bool created = false;
            try
            {
                using (Stream source = entry.Open())
                using (FileStream output = new FileStream(part, part == target ? FileMode.CreateNew : FileMode.Create, FileAccess.Write))
                {
                    created = true;
                    int count;
                    while ((count = source.Read(buffer, 0, buffer.Length)) > 0) output.Write(buffer, 0, count);
                    if (output.Length != entry.Length) throw new InvalidDataException("内置资源长度错误。");
                }
                if (part != target)
                {
                    if (file.Exists) File.Replace(part, target, null);
                    else File.Move(part, target);
                }
            }
            catch { if (created && File.Exists(part)) File.Delete(part); throw; }
        }
    }

    private static bool RuntimeComplete(string root, ZipArchive zip)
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
            var file = new FileInfo(Path.Combine(root, relative));
            var entry = zip.GetEntry(relative.Replace('\\', '/'));
            if (entry == null || !file.Exists || file.Length == 0 || file.Length != entry.Length) return false;
        }

        // Enumerating each folder returns sizes with the names. Avoid thousands
        // of separate file probes and catch missing tiles on every map.
        var requiredTiles = new string[256];
        for (int x = 0; x < 16; x++)
        for (int y = 0; y < 16; y++)
            requiredTiles[x * 16 + y] = "4_" + x + "_" + y + ".jpg";
        foreach (string folder in new[] {
            "map_dc", "map_df", "map_df_zl", "map_dg", "map_dsc", "map_gc", "map_gc_zl",
            "map_hdz", "map_jq", "map_jq_zl", "map_jzt", "map_ljd_pc", "map_ljd_zl",
            "map_mgjcq", "map_pc", "map_pc_zl", "map_qhz", "map_qhz_zl", "map_tjg", "map_wmsyh", "map_yz"
        })
        {
            var dir = new DirectoryInfo(Path.Combine(root, "assets", "maps", folder));
            if (!dir.Exists) return false;
            var seen = new System.Collections.Generic.HashSet<string>(StringComparer.OrdinalIgnoreCase);
            string prefix = "assets/maps/" + folder + "/";
            foreach (FileInfo tile in dir.EnumerateFiles("4_*.jpg"))
            {
                var entry = zip.GetEntry(prefix + tile.Name);
                if (entry != null && tile.Length > 0 && tile.Length == entry.Length) seen.Add(tile.Name);
            }
            if (!seen.IsSupersetOf(requiredTiles)) return false;
        }
        return true;
    }
}
