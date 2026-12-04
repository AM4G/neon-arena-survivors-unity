using System.Collections.Generic;
using UnityEngine;

/// <summary>
/// Spawns enemies outside camera view, difficulty curve, waves, boss timer.
/// </summary>
public class EnemySpawner : MonoBehaviour
{
    public static EnemySpawner Instance { get; private set; }
    public List<Enemy> Enemies { get; } = new List<Enemy>();
    public Enemy BossRef { get; private set; }

    float spawnTimer;
    float bossTimer = 60f;
    float waveTimer = 30f;
    public GameObject EnemyPrefab; // optional; if null, creates primitive at runtime

    void Awake() { Instance = this; }

    void Update()
    {
        if (GameManager.Instance == null || GameManager.Instance.CurrentState != GameManager.State.Playing) return;
        float t = GameManager.Instance.RunTime;

        spawnTimer -= Time.deltaTime;
        float interval = Mathf.Max(0.32f, 1.15f - t * 0.006f);
        if (spawnTimer <= 0f)
        {
            spawnTimer = interval;
            SpawnRandom();
            if (t > 90f && Random.value < 0.3f) SpawnRandom();
        }

        if (t >= bossTimer) { SpawnBoss(); bossTimer = t + 90f; }

        waveTimer -= Time.deltaTime;
        if (waveTimer <= 0f)
        {
            waveTimer = 30f;
            GameManager.Instance.SetWave(GameManager.Instance.Wave + 1);
            UIManager.Instance?.ShowWaveBanner(GameManager.Instance.Wave);
            for (int i = 0; i < 5; i++) SpawnRandom();
        }

        Enemies.RemoveAll(e => e == null || e.IsDead);
    }

    Enemy.EnemyType PickType()
    {
        float t = GameManager.Instance.RunTime;
        float r = Random.value;
        if (t > 120f && r < 0.14f) return Enemy.EnemyType.Tank;
        if (t > 45f && r < 0.32f) return Enemy.EnemyType.Spitter;
        if (t > 20f && r < 0.55f) return Enemy.EnemyType.Runner;
        return Enemy.EnemyType.Chaser;
    }

    void SpawnRandom() => Spawn(PickType());
    void SpawnBoss() { Spawn(Enemy.EnemyType.Boss); UIManager.Instance?.ShowToast("⚠️ BOSS INCOMING ⚠️"); AudioManager.Instance?.PlayBoss(); }

    void Spawn(Enemy.EnemyType type)
    {
        var player = PlayerController.Instance;
        if (player == null) return;
        float hpMul = (1f + GameManager.Instance.RunTime / 55f * 0.4f) * (1f + (GameManager.Instance.Wave - 1) * 0.12f);
        float ang = Random.Range(0f, Mathf.PI * 2f);
        float d = 14f + Random.Range(2f, 6f);
        Vector3 pos = player.transform.position + new Vector3(Mathf.Cos(ang) * d, 0f, Mathf.Sin(ang) * d);
        pos.x = Mathf.Clamp(pos.x, -28f, 28f);
        pos.z = Mathf.Clamp(pos.z, -28f, 28f);

        GameObject go;
        if (EnemyPrefab != null) go = Instantiate(EnemyPrefab, pos, Quaternion.identity);
        else go = GameBootstrap.CreateNeonPrimitive(PrimitiveType.Sphere, pos, type == Enemy.EnemyType.Boss ? 1.4f : 0.5f, Color.magenta);

        var e = go.AddComponent<Enemy>();
        e.Setup(type, hpMul);
        Enemies.Add(e);
        if (type == Enemy.EnemyType.Boss) { BossRef = e; UIManager.Instance?.SetBossBarVisible(true); }
    }

    public void OnBossKilled()
    {
        BossRef = null;
        UIManager.Instance?.SetBossBarVisible(false);
        UIManager.Instance?.ShowToast("👹 BOSS SLAIN! Chest dropped!");
    }

    public Enemy Nearest(Vector3 from, float maxDist = 999f)
    {
        Enemy best = null; float bd = maxDist;
        foreach (var e in Enemies)
        {
            if (e == null || e.IsDead) continue;
            float d = Vector3.Distance(from, e.transform.position);
            if (d < bd) { bd = d; best = e; }
        }
        return best;
    }

    public List<Enemy> NearestN(Vector3 from, int n)
    {
        var sorted = new List<Enemy>(Enemies);
        sorted.RemoveAll(e => e == null || e.IsDead);
        sorted.Sort((a, b) => Vector3.Distance(from, a.transform.position).CompareTo(Vector3.Distance(from, b.transform.position)));
        if (sorted.Count > n) sorted.RemoveRange(n, sorted.Count - n);
        return sorted;
    }
}
