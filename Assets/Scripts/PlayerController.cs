using System;
using UnityEngine;

/// <summary>
/// Top-down survivor player: WASD + touch joystick, dash with i-frames,
/// HP/XP/Level, magnet/armor/regen, 4 weapons.
/// Movement is transform-based (no physics) for reliability + manual collision.
/// </summary>
public class PlayerController : MonoBehaviour
{
    public static PlayerController Instance { get; private set; }

    [Header("Stats (set by hero + shop)")]
    public float maxHp = 100f;
    public float moveSpeed = 6f;
    public float magnetRadius = 3f;
    public float armor = 0f;
    public float regen = 0f;
    public float damageMultiplier = 1f;

    public float Hp { get; private set; }
    public int Level { get; private set; } = 1;
    public int Xp { get; private set; }
    public int XpNext { get; private set; } = 8;
    public bool IsDead => Hp <= 0f;

    // Weapons
    public int BoltLevel = 1;
    public int OrbitLevel = 0;
    public int NovaLevel = 0;
    public int LightningLevel = 0;

    float dashTime, dashCooldown, invulnTime, regenTick;
    Vector2 dashDir;
    public Vector2 MoveInput { get; private set; }
    public VirtualJoystick Joystick;

    public event Action OnLevelUp;
    public event Action OnHpChanged;
    public event Action OnXpChanged;

    void Awake()
    {
        Instance = this;
        Hp = maxHp;
    }

    public void ApplyHeroStats(float hp, float speed, float dmgMul, float armorVal)
    {
        int vit = SaveSystem.ShopLevel("vit");
        int swift = SaveSystem.ShopLevel("swift");
        int power = SaveSystem.ShopLevel("power");
        int magnet = SaveSystem.ShopLevel("magnet");
        maxHp = hp + vit * 10f;
        moveSpeed = speed * (1f + swift * 0.03f);
        damageMultiplier = dmgMul * (1f + power * 0.05f);
        armor = armorVal;
        magnetRadius = 3f * (1f + magnet * 0.12f);
        Hp = maxHp;
        OnHpChanged?.Invoke();
    }

    void Update()
    {
        if (GameManager.Instance == null || GameManager.Instance.CurrentState != GameManager.State.Playing) return;
        if (IsDead) return;

        // --- Input ---
        float mx = Input.GetAxisRaw("Horizontal");
        float my = Input.GetAxisRaw("Vertical");
        if (Joystick != null && Joystick.IsActive) { mx = Joystick.Horizontal; my = Joystick.Vertical; }
        MoveInput = new Vector2(mx, my);
        if (MoveInput.sqrMagnitude > 1f) MoveInput.Normalize();

        if (Input.GetButtonDown("Jump") || Input.GetKeyDown(KeyCode.Space) || Input.GetKeyDown(KeyCode.LeftShift))
            TryDash();

        dashCooldown = Mathf.Max(0f, dashCooldown - Time.deltaTime);
        invulnTime = Mathf.Max(0f, invulnTime - Time.deltaTime);

        // --- Movement ---
        Vector3 vel = Vector3.zero;
        if (dashTime > 0f)
        {
            dashTime -= Time.deltaTime;
            vel = new Vector3(dashDir.x, 0f, dashDir.y) * moveSpeed * 3.2f;
        }
        else
        {
            vel = new Vector3(MoveInput.x, 0f, MoveInput.y) * moveSpeed;
        }
        transform.position += vel * Time.deltaTime;
        transform.position = new Vector3(
            Mathf.Clamp(transform.position.x, -28f, 28f), 0.5f,
            Mathf.Clamp(transform.position.z, -28f, 28f));

        // Face movement direction
        if (MoveInput.sqrMagnitude > 0.1f)
        {
            float ang = Mathf.Atan2(MoveInput.x, MoveInput.y) * Mathf.Rad2Deg;
            transform.rotation = Quaternion.Euler(0f, ang, 0f);
        }

        // Regen
        if (regen > 0f)
        {
            Hp = Mathf.Min(maxHp, Hp + regen * Time.deltaTime);
            regenTick += Time.deltaTime;
            if (regenTick > 0.5f) { regenTick = 0f; OnHpChanged?.Invoke(); }
        }
    }

    public void TryDash()
    {
        if (dashCooldown > 0f || IsDead) return;
        Vector2 dir = MoveInput.sqrMagnitude > 0.1f ? MoveInput : new Vector2(transform.forward.x, transform.forward.z);
        if (dir.sqrMagnitude < 0.1f) dir = Vector2.up;
        dashDir = dir.normalized;
        dashTime = 0.18f;
        dashCooldown = 2.2f;
        AudioManager.Instance?.PlayDash();
    }

    public float DashReady01 => dashCooldown <= 0f ? 1f : 1f - dashCooldown / 2.2f;

    public void TakeDamage(float dmg)
    {
        if (invulnTime > 0f || dashTime > 0f || IsDead) return;
        if (GameManager.Instance.CurrentState != GameManager.State.Playing) return;
        dmg = Mathf.Max(1f, dmg - armor);
        Hp -= dmg;
        invulnTime = 0.35f;
        CameraFollow.Instance?.AddShake(0.25f);
        AudioManager.Instance?.PlayHurt();
        OnHpChanged?.Invoke();
        if (Hp <= 0f)
        {
            Hp = 0f;
            if (!GameManager.Instance.RevivedThisRun)
                GameManager.Instance.ShowRevive();
            else
                GameManager.Instance.GameOver();
        }
    }

    public void Heal(float amount)
    {
        Hp = Mathf.Min(maxHp, Hp + amount);
        OnHpChanged?.Invoke();
    }

    public void GainXp(int amount)
    {
        Xp += amount;
        AudioManager.Instance?.PlayPickup();
        while (Xp >= XpNext)
        {
            Xp -= XpNext;
            Level++;
            XpNext = Mathf.RoundToInt(8 + Level * 5 + Mathf.Pow(Level, 1.6f));
            OnLevelUp?.Invoke();
        }
        OnXpChanged?.Invoke();
    }

    public void Revive()
    {
        Hp = maxHp * 0.5f;
        invulnTime = 2f;
        GameManager.Instance.MarkRevived();
        OnHpChanged?.Invoke();
    }
}
