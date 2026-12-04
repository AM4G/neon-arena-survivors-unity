using System.IO;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.SceneManagement;
using UnityEngine;

/// <summary>
/// Generates the playable scene (Main.unity) from code, so no binary scene file
/// needs to be committed. Run via menu: Neon Arena > Create Main Scene
/// or automatically by CIBuild.PerformBuild() in GitHub Actions.
/// </summary>
public static class SceneSetup
{
    public const string ScenePath = "Assets/Scenes/Main.unity";

    [MenuItem("Neon Arena/Create Main Scene")]
    public static void CreateScene()
    {
        Directory.CreateDirectory("Assets/Scenes");
        var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);

        var go = new GameObject("GameBootstrap");
        go.AddComponent<GameBootstrap>();

        EditorSceneManager.SaveScene(scene, ScenePath);
        AssetDatabase.Refresh();

        EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(ScenePath, true) };
        Debug.Log("[NeonArena] Main scene created at " + ScenePath);
    }

    [MenuItem("Neon Arena/Configure Player Settings (Android)")]
    public static void ConfigurePlayer()
    {
        PlayerSettings.companyName = "NeonArena";
        PlayerSettings.productName = "Neon Arena Survivors";
        PlayerSettings.SetApplicationIdentifier(NamedBuildTarget.Android, "com.neonarena.survivors");
        PlayerSettings.bundleVersion = "1.0.0";
        PlayerSettings.Android.bundleVersionCode = 1;
        PlayerSettings.defaultInterfaceOrientation = UIOrientation.Portrait;
        PlayerSettings.allowedAutorotateToPortrait = true;
        PlayerSettings.allowedAutorotateToPortraitUpsideDown = false;
        PlayerSettings.allowedAutorotateToLandscapeLeft = false;
        PlayerSettings.allowedAutorotateToLandscapeRight = false;
        PlayerSettings.Android.minSdkVersion = AndroidSdkVersions.AndroidApiLevel24;
        PlayerSettings.Android.targetSdkVersion = AndroidSdkVersions.AndroidApiLevelAuto;
        PlayerSettings.SetScriptingBackend(NamedBuildTarget.Android, ScriptingImplementation.IL2CPP);
        PlayerSettings.Android.targetArchitectures = AndroidArchitecture.ARM64;
        PlayerSettings.Android.forceInternetPermission = false;
        PlayerSettings.Android.forceSDCardPermission = false;
        PlayerSettings.colorSpace = ColorSpace.Linear;
        QualitySettings.antiAliasing = 4;
        Debug.Log("[NeonArena] Player settings configured for Android");
    }
}
