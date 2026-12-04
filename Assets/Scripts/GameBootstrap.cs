using UnityEngine;
using UnityEngine.UI;

/// <summary>
/// ENTRY POINT. Builds the entire game at runtime: camera, lights, player, systems, UI.
/// This means the project needs ZERO imported art assets/prefabs — it compiles and builds
/// headless on a clean Unity install, which is what the GitHub Actions APK pipeline needs.
/// The scene only needs this one component (GameBootstrap.AddToScene does it via editor script).
/// </summary>
public class GameBootstrap : MonoBehaviour
{
    public static GameBootstrap Instance { get; private set; }

    GameObject playerGo;
    GameObject systemsGo;

    void Awake()
    {
        if (Instance != null && Instance != this) { Destroy(gameObject); return; }
        Instance = this;
        Application.targetFrameRate = 60;
        Screen.sleepTimeout = SleepTimeout.NeverSleep;
        QualitySettings.vSyncCount = 0;
        QualitySettings.antiAliasing = 4;

        BuildWorld();
        BuildSystems();
        BuildPlayer();
        BuildUI();
    }

    void BuildWorld()
    {
        // Camera
        var camGo = new GameObject("MainCamera");
        var cam = camGo.AddComponent<Camera>();
        cam.orthographic = true;
        cam.orthographicSize = 9.5f;
        cam.backgroundColor = new Color(0.02f, 0.02f, 0.06f);
        cam.clearFlags = CameraClearFlags.SolidColor;
        camGo.tag = "MainCamera";
        camGo.transform.position = new Vector3(0f, 18f, 0f);
        camGo.transform.rotation = Quaternion.Euler(90f, 0f, 0f);
        camGo.AddComponent<CameraFollow>();
        camGo.AddComponent<AudioListener>();

        // Lights: neon key + dark ambient
        var lightGo = new GameObject("KeyLight");
        var light = lightGo.AddComponent<Light>();
        light.type = LightType.Directional;
        light.color = new Color(0.75f, 0.85f, 1f);
        light.intensity = 1.15f;
        lightGo.transform.rotation = Quaternion.Euler(50f, -30f, 0f);
        RenderSettings.ambientMode = UnityEngine.Rendering.AmbientMode.Flat;
        RenderSettings.ambientLight = new Color(0.16f, 0.18f, 0.30f);
        RenderSettings.fog = false;

        // Arena floor
        var floor = CreateNeonPrimitive(PrimitiveType.Cube, new Vector3(0f, -0.5f, 0f), 1f, new Color(0.04f, 0.05f, 0.12f));
        floor.name = "ArenaFloor";
        floor.transform.localScale = new Vector3(64f, 1f, 64f);
        var fr = floor.GetComponent<Renderer>();
        fr.material.color = new Color(0.04f, 0.05f, 0.12f);

        // Neon border walls
        CreateBorder(new Vector3(0f, 0.4f, 32f), new Vector3(64f, 0.8f, 0.6f), new Color(1f, 0.3f, 1f));
        CreateBorder(new Vector3(0f, 0.4f, -32f), new Vector3(64f, 0.8f, 0.6f), new Color(1f, 0.3f, 1f));
        CreateBorder(new Vector3(32f, 0.4f, 0f), new Vector3(0.6f, 0.8f, 64f), new Color(0f, 0.9f, 1f));
        CreateBorder(new Vector3(-32f, 0.4f, 0f), new Vector3(0.6f, 0.8f, 64f), new Color(0f, 0.9f, 1f));

        // Grid lines on floor for that neon arena look
        for (int i = -4; i <= 4; i++)
        {
            var lineZ = CreateBorder(new Vector3(0f, 0.01f, i * 7f), new Vector3(60f, 0.02f, 0.08f), new Color(0f, 0.5f, 0.8f) * 0.5f);
            var lineX = CreateBorder(new Vector3(i * 7f, 0.01f, 0f), new Vector3(0.08f, 0.02f, 60f), new Color(0f, 0.5f, 0.8f) * 0.5f);
            lineZ.name = "GridZ"; lineX.name = "GridX";
        }
    }

    GameObject CreateBorder(Vector3 pos, Vector3 scale, Color color)
    {
        var go = CreateNeonPrimitive(PrimitiveType.Cube, pos, 1f, color);
        go.transform.localScale = scale;
        return go;
    }

    void BuildSystems()
    {
        systemsGo = new GameObject("Systems");
        systemsGo.AddComponent<GameManager>();
        systemsGo.AddComponent<EnemySpawner>();
        systemsGo.AddComponent<WeaponSystem>();
        systemsGo.AddComponent<UpgradeSystem>();
        systemsGo.AddComponent<AudioManager>();
    }

    void BuildPlayer()
    {
        playerGo = CreateNeonPrimitive(PrimitiveType.Sphere, new Vector3(0f, 0.6f, 0f), 0.55f, new Color(0f, 0.9f, 1f));
        playerGo.name = "Player";
        var pc = playerGo.AddComponent<PlayerController>();
        var hero = HeroDef.Get(SaveSystem.HeroId);
        pc.ApplyHeroStats(hero.Hp, hero.Speed, hero.DamageMul, hero.Armor);
        // remove collider (we do manual collision)
        var col = playerGo.GetComponent<Collider>();
        if (col != null) Destroy(col);
        Destroy(playerGo.GetComponent<Rigidbody>());
    }

    void BuildUI()
    {
        var uiGo = new GameObject("UI");
        uiGo.transform.SetParent(transform, false);
        uiGo.AddComponent<UIManager>();
    }

    // ---------------- Run flow ----------------
    public void StartRun()
    {
        ClearWorld();
        UpgradeSystem.Instance.ResetRun();
        WeaponSystem.Instance.ClearAll();
        var pc = PlayerController.Instance;
        var hero = HeroDef.Get(SaveSystem.HeroId);
        pc.ApplyHeroStats(hero.Hp, hero.Speed, hero.DamageMul, hero.Armor);
        pc.transform.position = new Vector3(0f, 0.6f, 0f);
        pc.BoltLevel = 1; pc.OrbitLevel = 0; pc.NovaLevel = 0; pc.LightningLevel = 0;
        pc.armor = hero.Armor; pc.regen = 0f;
        GameManager.Instance.StartRun();
        UIManager.Instance.ShowWaveBanner(1);
    }

    public void RestartRun() => StartRun();

    public void QuitToMenu()
    {
        GameManager.Instance.CaptureEarned();
        GameManager.Instance.QuitToMenu();
        ClearWorld();
    }

    void ClearWorld()
    {
        foreach (var e in new System.Collections.Generic.List<Enemy>(EnemySpawner.Instance.Enemies))
            if (e != null) Destroy(e.gameObject);
        EnemySpawner.Instance.Enemies.Clear();
        WeaponSystem.Instance.ClearAll();
        foreach (var p in Object.FindObjectsByType<Projectile>(FindObjectsSortMode.None)) if (p != null) Destroy(p.gameObject);
        foreach (var p in Object.FindObjectsByType<Pickup>(FindObjectsSortMode.None)) Destroy(p.gameObject);
        foreach (var dx in Object.FindObjectsByType<DamageNumber>(FindObjectsSortMode.None)) Destroy(dx.gameObject);
    }

    void OnDestroy() { if (Instance == this) Instance = null; }

    // ---------------- Shared primitive factory ----------------
    public static GameObject CreateNeonPrimitive(PrimitiveType type, Vector3 pos, float scale, Color color)
    {
        var go = GameObject.CreatePrimitive(type);
        go.transform.position = pos;
        go.transform.localScale = Vector3.one * scale;
        var rend = go.GetComponent<Renderer>();
        if (rend != null)
        {
            var mat = new Material(Shader.Find("Standard"));
            mat.color = color;
            mat.EnableKeyword("_EMISSION");
            mat.SetColor("_EmissionColor", color * 0.55f);
            mat.globalIlluminationFlags = MaterialGlobalIlluminationFlags.None;
            rend.material = mat;
        }
        // The game uses manual distance collision — physics colliders would only cost performance.
        var col = go.GetComponent<Collider>();
        if (col != null) Destroy(col);
        return go;
    }

    // Add this component automatically in builds too (safety net if scene is empty)
    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.BeforeSceneLoad)]
    static void EnsureBootstrap()
    {
        if (FindFirstObjectByType<GameBootstrap>() == null)
        {
            var go = new GameObject("GameBootstrap");
            go.AddComponent<GameBootstrap>();
        }
    }
}

/// <summary>Hero definitions matching the HTML MVP balance.</summary>
public struct HeroDef
{
    public string Id, Name, Desc;
    public float Hp, Speed, DamageMul, Armor;

    public static HeroDef Get(string id)
    {
        if (id == "blaze")
            return new HeroDef { Id = "blaze", Name = "BLAZE", Desc = "Fast & fragile, +20% damage", Hp = 75f, Speed = 7.2f, DamageMul = 1.2f, Armor = 0f };
        if (id == "titan")
            return new HeroDef { Id = "titan", Name = "TITAN", Desc = "Slow tank, +50 HP armor", Hp = 150f, Speed = 5.2f, DamageMul = 0.9f, Armor = 4f };
        return new HeroDef { Id = "nova", Name = "NOVA", Desc = "Balanced survivor", Hp = 100f, Speed = 6f, DamageMul = 1f, Armor = 0f };
    }
}
