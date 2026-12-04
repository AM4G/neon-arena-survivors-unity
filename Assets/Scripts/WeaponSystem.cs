using System.Collections.Generic;
using UnityEngine;

/// <summary>
/// 4 auto-weapons: Bolt (projectiles), Orbit (blades), Nova (AoE pulse), Lightning (chain).
/// Uses simple pooling via lists (MVP scale).
/// </summary>
public class WeaponSystem : MonoBehaviour
{
    public static WeaponSystem Instance { get; private set; }

    readonly List<Projectile> projectiles = new List<Projectile>();
    readonly List<Projectile> enemyProjectiles = new List<Projectile>();
    readonly List<GameObject> orbitBlades = new List<GameObject>();
    readonly List<LightningBolt> bolts = new List<LightningBolt>();

    float boltTimer, novaTimer, lightTimer, orbitAngle;

    void Awake() { Instance = this; }

    void Update()
    {
        if (GameManager.Instance == null || GameManager.Instance.CurrentState != GameManager.State.Playing) return;
        var player = PlayerController.Instance;
        if (player == null || player.IsDead) return;

        // --- Bolt ---
        boltTimer -= Time.deltaTime;
        if (boltTimer <= 0f) boltTimer = FireBolt(player);

        // --- Nova ---
        if (player.NovaLevel > 0)
        {
            novaTimer -= Time.deltaTime;
            if (novaTimer <= 0f) novaTimer = DoNova(player);
        }

        // --- Lightning ---
        if (player.LightningLevel > 0)
        {
            lightTimer -= Time.deltaTime;
            if (lightTimer <= 0f) lightTimer = DoLightning(player);
        }

        // --- Orbit ---
        orbitAngle += Time.deltaTime * 3.2f;
        UpdateOrbit(player);

        // Cleanup dead projectiles
        projectiles.RemoveAll(p => p == null || p.IsDead);
        enemyProjectiles.RemoveAll(p => p == null || p.IsDead);
        bolts.RemoveAll(b => b == null || b.Life <= 0f);
    }

    float FireBolt(PlayerController player)
    {
        int lvl = player.BoltLevel;
        int count = 1 + (lvl - 1) / 2;
        float dmg = 14f + lvl * 5f;
        float rate = Mathf.Max(0.28f, 0.62f - lvl * 0.04f);
        int pierce = lvl >= 4 ? 1 : 0;

        var targets = EnemySpawner.Instance.NearestN(player.transform.position, count);
        if (targets.Count == 0) return 0.4f;

        foreach (var t in targets)
        {
            Vector3 dir = (t.transform.position - player.transform.position).normalized;
            var p = SpawnProjectile(player.transform.position, dir, dmg, pierce, false);
            projectiles.Add(p);
        }
        AudioManager.Instance?.PlayShoot();
        return rate;
    }

    float DoNova(PlayerController player)
    {
        int lvl = player.NovaLevel;
        float radius = 3f + lvl * 0.7f;
        float dmg = 16f + lvl * 9f;
        ShowNovaRing(player.transform.position, radius);
        foreach (var e in new List<Enemy>(EnemySpawner.Instance.Enemies))
        {
            if (e == null || e.IsDead) continue;
            if (Vector3.Distance(player.transform.position, e.transform.position) < radius + e.Radius)
            {
                Vector3 knock = (e.transform.position - player.transform.position).normalized * 2.5f;
                e.TakeDamage(dmg, knock);
            }
        }
        CameraFollow.Instance?.AddShake(0.12f);
        AudioManager.Instance?.PlayNova();
        return Mathf.Max(1.4f, 3.2f - lvl * 0.25f);
    }

    float DoLightning(PlayerController player)
    {
        int lvl = player.LightningLevel;
        int chains = 2 + lvl;
        float dmg = 18f + lvl * 8f;
        var targets = EnemySpawner.Instance.NearestN(player.transform.position, chains);
        if (targets.Count == 0) return 0.5f;
        Vector3 prev = player.transform.position;
        foreach (var t in targets)
        {
            SpawnBoltVisual(prev, t.transform.position);
            t.TakeDamage(dmg);
            prev = t.transform.position;
        }
        AudioManager.Instance?.PlayZap();
        return Mathf.Max(1.0f, 2.4f - lvl * 0.2f);
    }

    void UpdateOrbit(PlayerController player)
    {
        int lvl = player.OrbitLevel;
        // Sync blade count
        int want = lvl > 0 ? 1 + lvl : 0;
        while (orbitBlades.Count < want)
        {
            var blade = GameBootstrap.CreateNeonPrimitive(PrimitiveType.Cube, Vector3.zero, 0.35f, Color.yellow);
            blade.transform.localScale = new Vector3(0.7f, 0.15f, 0.25f);
            orbitBlades.Add(blade);
        }
        while (orbitBlades.Count > want)
        {
            Destroy(orbitBlades[orbitBlades.Count - 1]);
            orbitBlades.RemoveAt(orbitBlades.Count - 1);
        }
        if (want == 0) return;
        float radius = 2.2f + lvl * 0.25f;
        float dmg = 10f + lvl * 5f;
        for (int i = 0; i < want; i++)
        {
            float a = orbitAngle + i * Mathf.PI * 2f / want;
            Vector3 bp = player.transform.position + new Vector3(Mathf.Cos(a) * radius, 0.3f, Mathf.Sin(a) * radius);
            orbitBlades[i].transform.position = bp;
            orbitBlades[i].transform.rotation = Quaternion.Euler(0f, -a * Mathf.Rad2Deg, 0f);
            foreach (var e in EnemySpawner.Instance.Enemies)
            {
                if (e == null || e.IsDead) continue;
                if (Vector3.Distance(bp, e.transform.position) < e.Radius + 0.45f)
                {
                    Vector3 knock = new Vector3(Mathf.Cos(a), 0f, Mathf.Sin(a)) * 1.2f;
                    e.TakeDamage(dmg, knock);
                }
            }
        }
    }

    Projectile SpawnProjectile(Vector3 pos, Vector3 dir, float dmg, int pierce, bool enemy)
    {
        var go = GameBootstrap.CreateNeonPrimitive(PrimitiveType.Sphere, pos, 0.18f, enemy ? Color.green : Color.cyan);
        var p = go.AddComponent<Projectile>();
        p.Setup(dir, dmg, pierce, enemy);
        return p;
    }

    public void SpawnEnemyProjectile(Vector3 pos, Vector3 dir, float dmg)
    {
        enemyProjectiles.Add(SpawnProjectile(pos, dir, dmg, 0, true));
    }

    void ShowNovaRing(Vector3 pos, float radius)
    {
        var ring = GameBootstrap.CreateNeonPrimitive(PrimitiveType.Cylinder, pos + Vector3.up * 0.08f, 1f, new Color(0.5f, 0.3f, 1f));
        ring.name = "NovaRing";
        ring.transform.localScale = new Vector3(radius * 2f, 0.04f, radius * 2f);
        ring.AddComponent<NovaRingFx>();
    }

    public void ClearProjectiles()
    {
        foreach (var p in projectiles) if (p != null) Destroy(p.gameObject);
        foreach (var p in enemyProjectiles) if (p != null) Destroy(p.gameObject);
        projectiles.Clear();
        enemyProjectiles.Clear();
    }

    void SpawnBoltVisual(Vector3 a, Vector3 b)
    {
        var go = new GameObject("Bolt");
        var line = go.AddComponent<LineRenderer>();
        line.positionCount = 2;
        line.SetPosition(0, a + Vector3.up * 0.5f);
        line.SetPosition(1, b + Vector3.up * 0.5f);
        line.startWidth = 0.08f; line.endWidth = 0.08f;
        line.material = new Material(Shader.Find("Unlit/Color")) { color = Color.yellow };
        bolts.Add(go.AddComponent<LightningBolt>());
    }

    public void ClearAll()
    {
        ClearProjectiles();
        foreach (var b in orbitBlades) if (b != null) Destroy(b);
        orbitBlades.Clear();
    }
}

public class LightningBolt : MonoBehaviour
{
    public float Life = 0.18f;
    void Update() { Life -= Time.deltaTime; if (Life <= 0f) Destroy(gameObject); }
}

/// <summary>Expanding, fading shockwave ring.</summary>
public class NovaRingFx : MonoBehaviour
{
    float life = 0.3f;
    float maxLife = 0.3f;
    Vector3 startScale;
    Renderer rend;

    void Start()
    {
        startScale = transform.localScale;
        rend = GetComponent<Renderer>();
    }

    void Update()
    {
        life -= Time.deltaTime;
        float p = 1f - Mathf.Clamp01(life / maxLife);
        transform.localScale = new Vector3(startScale.x * (0.55f + p * 0.55f), startScale.y, startScale.z * (0.55f + p * 0.55f));
        if (rend != null)
        {
            var c = rend.material.color;
            c.a = 1f - p;
            rend.material.color = c;
        }
        if (life <= 0f) Destroy(gameObject);
    }
}
