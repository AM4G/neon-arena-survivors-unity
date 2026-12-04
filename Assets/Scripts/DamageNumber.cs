using UnityEngine;

/// <summary>Floating 3D damage text. Uses TextMesh so it needs no font asset import.</summary>
public class DamageNumber : MonoBehaviour
{
    float life = 0.7f;
    Vector3 vel;

    public static void Spawn(Vector3 pos, string text, Color color)
    {
        // Avoid spawning hundreds of TextMeshes: cap by sampling
        if (Random.value > 0.55f) return;
        var go = new GameObject("Dmg");
        go.transform.position = pos;
        var tm = go.AddComponent<TextMesh>();
        tm.text = text;
        tm.fontSize = 48;
        var font = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
        if (font == null) font = Resources.GetBuiltinResource<Font>("Arial.ttf");
        if (font != null) tm.font = font;
        tm.characterSize = 0.06f;
        tm.anchor = TextAnchor.MiddleCenter;
        tm.color = color;
        tm.fontStyle = FontStyle.Bold;
        var d = go.AddComponent<DamageNumber>();
        d.vel = new Vector3(Random.Range(-0.6f, 0.6f), 2.4f, 0f);
        go.transform.rotation = Quaternion.Euler(60f, 0f, 0f);
    }

    void Update()
    {
        transform.position += vel * Time.deltaTime;
        vel.y -= 3f * Time.deltaTime;
        life -= Time.deltaTime;
        var tm = GetComponent<TextMesh>();
        if (tm != null)
        {
            var c = tm.color; c.a = Mathf.Clamp01(life / 0.7f); tm.color = c;
        }
        if (life <= 0f) Destroy(gameObject);
    }
}
