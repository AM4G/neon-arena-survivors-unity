using UnityEngine;

/// <summary>Simple projectile with pierce + lifetime. Manual collision vs enemies/player.</summary>
public class Projectile : MonoBehaviour
{
    Vector3 vel;
    float dmg;
    int pierce;
    float life;
    bool enemy;
    public bool IsDead => life <= 0f;

    public void Setup(Vector3 dir, float damage, int pierceCount, bool isEnemy)
    {
        vel = dir * (isEnemy ? 8f : 14f);
        dmg = damage; pierce = pierceCount; enemy = isEnemy; life = isEnemy ? 2f : 1.2f;
    }

    void Update()
    {
        if (GameManager.Instance == null || GameManager.Instance.CurrentState != GameManager.State.Playing) return;
        transform.position += vel * Time.deltaTime;
        life -= Time.deltaTime;
        if (life <= 0f) { Destroy(gameObject); return; }
        if (Mathf.Abs(transform.position.x) > 32f || Mathf.Abs(transform.position.z) > 32f) { Destroy(gameObject); return; }

        if (enemy)
        {
            var player = PlayerController.Instance;
            if (player != null && !player.IsDead && Vector3.Distance(transform.position, player.transform.position) < 0.75f)
            {
                player.TakeDamage(dmg);
                Destroy(gameObject);
            }
            return;
        }

        foreach (var e in EnemySpawner.Instance.Enemies)
        {
            if (e == null || e.IsDead) continue;
            if (Vector3.Distance(transform.position, e.transform.position) < 0.25f + e.Radius)
            {
                e.TakeDamage(dmg, vel.normalized * 0.8f);
                if (pierce > 0) pierce--;
                else { Destroy(gameObject); break; }
            }
        }
    }
}
