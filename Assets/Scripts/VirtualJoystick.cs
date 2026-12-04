using UnityEngine;
using UnityEngine.EventSystems;

/// <summary>Touch joystick for Android. Drag anywhere on the joystick area to move.</summary>
public class VirtualJoystick : MonoBehaviour, IPointerDownHandler, IDragHandler, IPointerUpHandler
{
    public RectTransform Knob;
    public RectTransform Area;     // full-screen touch catcher (invisible, lower half)
    public float Radius = 130f;

    RectTransform rt;
    Vector2 origin;
    public bool IsActive { get; private set; }
    public float Horizontal { get; private set; }
    public float Vertical { get; private set; }

    void Awake()
    {
        rt = transform as RectTransform;
        origin = rt.anchoredPosition;
    }

    public void OnPointerDown(PointerEventData e)
    {
        IsActive = true;
        OnDrag(e);
    }

    public void OnDrag(PointerEventData e)
    {
        if (!IsActive) return;
        Vector2 local;
        RectTransformUtility.ScreenPointToLocalPointInRectangle(rt, e.position, e.pressEventCamera, out local);
        Vector2 v = Vector2.ClampMagnitude(local, Radius);
        if (Knob != null) Knob.anchoredPosition = v;
        Horizontal = v.x / Radius;
        Vertical = v.y / Radius;
        if (Mathf.Abs(Horizontal) < 0.12f) Horizontal = 0f;
        if (Mathf.Abs(Vertical) < 0.12f) Vertical = 0f;
    }

    public void OnPointerUp(PointerEventData e)
    {
        IsActive = false;
        Horizontal = 0f; Vertical = 0f;
        if (Knob != null) Knob.anchoredPosition = Vector2.zero;
    }
}
