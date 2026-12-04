using System;
using System.IO;
using UnityEditor;
using UnityEditor.Build.Reporting;
using UnityEngine;

/// <summary>
/// Entry point for GitHub Actions: generates the scene, configures Android,
/// builds NeonArenaSurvivors.apk, and fails the CI job if the build fails.
/// </summary>
public static class CIBuild
{
    public static void PerformBuild()
    {
        try
        {
            SceneSetup.CreateScene();
            SceneSetup.ConfigurePlayer();

            string outDir = Path.Combine(Directory.GetCurrentDirectory(), "build");
            Directory.CreateDirectory(outDir);
            string apkPath = Path.Combine(outDir, "NeonArenaSurvivors.apk");

            var options = new BuildPlayerOptions
            {
                scenes = new[] { SceneSetup.ScenePath },
                locationPathName = apkPath,
                target = BuildTarget.Android,
                targetGroup = BuildTargetGroup.Android,
                options = BuildOptions.None
            };

            BuildReport report = BuildPipeline.BuildPlayer(options);
            BuildSummary summary = report.summary;

            Debug.Log($"[NeonArena] Build result: {summary.result} size={summary.totalSize} errors={summary.totalErrors}");

            if (summary.result != BuildResult.Succeeded)
            {
                EditorApplication.Exit(1);
                return;
            }
            if (!File.Exists(apkPath))
            {
                Debug.LogError("[NeonArena] APK file missing at " + apkPath);
                EditorApplication.Exit(1);
                return;
            }
            Debug.Log("[NeonArena] APK OK -> " + apkPath);
            EditorApplication.Exit(0);
        }
        catch (Exception e)
        {
            Debug.LogError("[NeonArena] Build exception: " + e);
            EditorApplication.Exit(1);
        }
    }
}
