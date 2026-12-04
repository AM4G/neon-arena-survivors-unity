using UnityEngine;

/// <summary>XP gem / heal / chest pickup with magnet attraction.</summary>
public class Pickup : MonoBehaviour
{
    public enum Kind { Xp, Heal, Chest }
    public Kind Type;
    public int XpValue;
    Vector3 vel;

    public static void SpawnXp(Vector3 pos, int value)
    {
        var go = GameBootstrap.CreateNeonPrimitive(PrimitiveType.Sphere, pos, value >= 5 ? 0.28f : 0.2f, value >= 5 ? new Color(0.5f, 0.3f, 1f) : Color.cyan);
        var p = go.AddComponent<Pickup>();
        p.Type = Kind.Xp; p.XpValue = value; p.vel = Random.insideUnitSphere * 1.2f; p.vel.y = 0f;
    }
    public static void SpawnHeal(Vector3 pos)
    {
        var go = GameBootstrap.CreateNeonPrimitive(PrimitiveType.Sphere, pos, 0.32f, Color.green);
        var p = go.AddComponent<Pickup>();
        p.Type = Kind.Heal; p.vel = Vector3.zero;
    }
    public static void SpawnChest(Vector3 pos)
    {
        var go = GameBootstrap.CreateNeonPrimitive(PrimitiveType.Cube, pos, 0.7f, Color.yellow);
        var p = go.AddComponent<Pickup>();
        p.Type = Kind.Chest; p.vel = Vector3.zero;
    }

    void Update()
    {
        if (GameManager.Instance == null || GameManager.Instance.CurrentState != GameManager.State.Playing) return;
        var player = PlayerController.Instance;
        if (player == null || player.IsDead) return;

        transform.position += vel * Time.deltaTime;
        vel *= 0.9f;
        if (Type == Kind.Chest) transform.Rotate(Vector3.up, 90f * Time.deltaTime);

        float d = Vector3.Distance(transform.position, player.transform.position);
        if (d < player.magnetRadius)
        {
            Vector3 dir = (player.transform.position - transform.position).normalized;
            float pull = 12f * (1f - d / player.magnetRadius) + 3f;
            transform.position += dir * pull * Time.deltaTime;
        }
        if (d < 0.9f)
        {
            switch (Type)
            {
                case Kind.Xp: player.GainXp(XpValue); break;
                case Kind.Heal: player.Heal(20f); DamageNumber.Spawn(player.transform.position + Vector3.up, "+20 HP", Color.green); AudioManager.Instance?.PlayPickup(); break;
                case Kind.Chest: UpgradeSystem.Instance?.OpenChest(); break;
            }
            Destroy(gameObject);
        }
    }
}
