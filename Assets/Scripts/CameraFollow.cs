using UnityEngine;

/// <summary>Orthographic top-down follow camera with screen shake.</summary>
public class CameraFollow : MonoBehaviour
{
    public static CameraFollow Instance { get; private set; }
    float shake;
    Vector3 offset = new Vector3(0f, 18f, 0f);

    void Awake() { Instance = this; }

    public void AddShake(float amount) => shake = Mathf.Min(shake + amount, 0.6f);

    void LateUpdate()
    {
        var player = PlayerController.Instance;
        if (player == null) return;
        Vector3 target = player.transform.position + offset;
        transform.position = Vector3.Lerp(transform.position, target, 8f * Time.deltaTime);
        if (shake > 0.001f)
        {
            transform.position += Random.insideUnitSphere * shake;
            shake *= 0.88f;
        }
        transform.rotation = Quaternion.Euler(90f, 0f, 0f);
    }
}
