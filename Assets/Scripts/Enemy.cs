using UnityEngine;

/// <summary>
/// Enemy with 5 types, HP scaling, knockback, hit-flash, separation.
/// Drops XP gems / heal / chest on death.
/// </summary>
public class Enemy : MonoBehaviour
{
    public enum EnemyType { Chaser, Runner, Tank, Spitter, Boss }

    public EnemyType Type;
    public float Hp;
    public float MaxHp;
    public float Speed;
    public float Radius = 0.5f;
    public int XpValue = 1;
    public float Damage = 10f;
    public int ScoreValue = 10;

    Vector3 knockback;
    float hitFlash;
    float shootCooldown;
    Renderer rend;
    Material baseMat;

    public bool IsDead => Hp <= 0f;

    public void Setup(EnemyType type, float hpMul)
    {
        Type = type;
        switch (type)
        {
            case EnemyType.Chaser: Hp = MaxHp = 22f * hpMul; Speed = 2.6f; Radius = 0.5f; XpValue = 1; Damage = 10f; ScoreValue = 10; break;
            case EnemyType.Runner: Hp = MaxHp = 12f * hpMul; Speed = 4.8f; Radius = 0.42f; XpValue = 1; Damage = 8f; ScoreValue = 15; break;
            case EnemyType.Tank: Hp = MaxHp = 130f * hpMul; Speed = 1.4f; Radius = 0.9f; XpValue = 4; Damage = 20f; ScoreValue = 40; break;
            case EnemyType.Spitter: Hp = MaxHp = 30f * hpMul; Speed = 2.2f; Radius = 0.5f; XpValue = 2; Damage = 12f; ScoreValue = 25; break;
            case EnemyType.Boss: Hp = MaxHp = 900f * hpMul; Speed = 1.7f; Radius = 1.4f; XpValue = 30; Damage = 30f; ScoreValue = 500; break;
        }
        shootCooldown = Random.Range(1f, 2f);
        rend = GetComponent<Renderer>();
        if (rend != null) baseMat = rend.material;
        ApplyColor();
    }

    void ApplyColor()
    {
        if (rend == null) return;
        Color c;
        if (Type == EnemyType.Chaser) c = new Color(1f, 0.3f, 1f);
        else if (Type == EnemyType.Runner) c = new Color(1f, 0.9f, 0f);
        else if (Type == EnemyType.Tank) c = new Color(1f, 0.18f, 0.33f);
        else if (Type == EnemyType.Spitter) c = new Color(0f, 1f, 0.6f);
        else if (Type == EnemyType.Boss) c = new Color(1f, 0f, 0.3f);
        else c = Color.magenta;
        rend.material.color = c;
        rend.material.SetColor("_EmissionColor", c * 0.6f);
    }

    void Update()
    {
        if (GameManager.Instance == null || GameManager.Instance.CurrentState != GameManager.State.Playing) return;
        var player = PlayerController.Instance;
        if (player == null || player.IsDead) return;

        hitFlash = Mathf.Max(0f, hitFlash - Time.deltaTime);
        if (rend != null && baseMat != null)
            rend.material.SetColor("_EmissionColor", hitFlash > 0f ? Color.white : baseMat.GetColor("_EmissionColor"));

        Vector3 toPlayer = player.transform.position - transform.position;
        toPlayer.y = 0f;
        float dist = toPlayer.magnitude;
        Vector3 dir = dist > 0.01f ? toPlayer / dist : Vector3.zero;

        // Separation from nearby enemies (cheap O(n) handled by spawner list is okay for MVP scale)
        Vector3 sep = Vector3.zero;
        foreach (var e in EnemySpawner.Instance.Enemies)
        {
            if (e == this || e.IsDead) continue;
            Vector3 d = transform.position - e.transform.position;
            float dd = d.magnitude;
            if (dd > 0.01f && dd < Radius + e.Radius + 0.3f) sep += d / dd * (1f - dd / (Radius + e.Radius + 0.3f));
        }

        Vector3 vel = dir * Speed + sep * 2f + knockback;
        transform.position += vel * Time.deltaTime;
        knockback *= 0.88f;

        // Spitter ranged attack
        if (Type == EnemyType.Spitter)
        {
            shootCooldown -= Time.deltaTime;
            if (shootCooldown <= 0f && dist < 12f)
            {
                shootCooldown = 2.2f;
                WeaponSystem.Instance?.SpawnEnemyProjectile(transform.position, dir, Damage);
            }
        }

        // Touch damage
        if (dist < Radius + 0.55f) player.TakeDamage(Damage);
    }

    public void TakeDamage(float dmg, Vector3 knock = default)
    {
        if (IsDead) return;
        Hp -= dmg * PlayerController.Instance.damageMultiplier;
        hitFlash = 0.08f;
        knockback += knock;
        DamageNumber.Spawn(transform.position + Vector3.up * 0.8f, Mathf.RoundToInt(dmg).ToString(), Color.white);
        AudioManager.Instance?.PlayHit();
        if (Hp <= 0f) Die();
    }

    void Die()
    {
        GameManager.Instance.AddKill(ScoreValue, Type == EnemyType.Boss ? 25 : 1);
        CameraFollow.Instance?.AddShake(Type == EnemyType.Boss ? 0.5f : 0.08f);
        AudioManager.Instance?.PlayDie();

        // Drop XP gems (split into 5s and 1s like HTML version)
        int remaining = XpValue;
        while (remaining > 0)
        {
            int v = remaining >= 5 ? 5 : 1;
            Pickup.SpawnXp(transform.position + Random.insideUnitSphere * 0.4f, v);
            remaining -= v;
        }
        if (Type == EnemyType.Boss)
        {
            Pickup.SpawnChest(transform.position);
            EnemySpawner.Instance.OnBossKilled();
        }
        else if (Random.value < 0.02f) Pickup.SpawnHeal(transform.position);

        Destroy(gameObject);
    }
}
