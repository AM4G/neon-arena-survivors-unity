using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;

/// <summary>
/// Complete runtime-built UI (no prefabs/assets needed → compiles headless).
/// Uses the legacy uGUI (com.unity.ugui) which ships with every Unity project.
/// </summary>
public class UIManager : MonoBehaviour
{
    public static UIManager Instance { get; private set; }

    Canvas canvas;
    Font font;

    // HUD
    Text timerText, killsText, coinsText, hpText, levelText, xpText;
    Image hpFill, xpFill, dashFill, bossFill;
    GameObject hudRoot, bossBarRoot, dashButton, joystickRoot;
    RectTransform stickKnob;
    Text toastText, waveBannerText;
    GameObject toastRoot, waveRoot;

    // Screens
    GameObject menuScreen, levelUpScreen, pauseScreen, reviveScreen, gameOverScreen;
    Text menuCoins, bestText, shopCoinsText, levelUpTitle;
    Transform cardsRoot, heroGrid, shopGrid;
    Text reviveTimerText;
    float reviveCountdown;
    Text finalTime, finalKills, finalLevel, finalCoins, finalScore;
    string selectedHero = "nova";
    readonly List<GameObject> heroesPanelCache = new List<GameObject>();

    void Awake()
    {
        Instance = this;
        font = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
        if (font == null) font = Resources.GetBuiltinResource<Font>("Arial.ttf");
        BuildCanvas();
        BuildHUD();
        BuildMenu();
        BuildLevelUp();
        BuildPause();
        BuildRevive();
        BuildGameOver();
        GameManager.Instance.OnStateChanged += OnStateChanged;
        GameManager.Instance.OnStatsChanged += RefreshHUD;
        PlayerController.Instance.OnHpChanged += RefreshHUD;
        PlayerController.Instance.OnXpChanged += RefreshHUD;
        PlayerController.Instance.OnLevelUp += () => UpgradeSystem.Instance.OpenLevelUp();
    }

    // ---------------- helpers ----------------
    RectTransform NewRect(string name, Transform parent)
    {
        var go = new GameObject(name, typeof(RectTransform));
        go.transform.SetParent(parent, false);
        return go.GetComponent<RectTransform>();
    }

    Image Panel(Transform parent, string name, Color color)
    {
        var rt = NewRect(name, parent);
        var img = rt.gameObject.AddComponent<Image>();
        img.color = color;
        return img;
    }

    Text Label(Transform parent, string text, int size, Color color, TextAnchor anchor = TextAnchor.MiddleCenter)
    {
        var rt = NewRect("Label", parent);
        var t = rt.gameObject.AddComponent<Text>();
        t.font = font; t.text = text; t.fontSize = size; t.color = color;
        t.alignment = anchor; t.horizontalOverflow = HorizontalWrapMode.Wrap; t.verticalOverflow = VerticalWrapMode.Overflow;
        t.raycastTarget = false;
        return t;
    }

    Button MakeButton(Transform parent, string text, Vector2 size, Color color, Vector2 pos, System.Action onClick)
    {
        var rt = NewRect("Button_" + text, parent);
        rt.sizeDelta = size;
        rt.anchoredPosition = pos;
        var img = rt.gameObject.AddComponent<Image>();
        img.color = color;
        var btn = rt.gameObject.AddComponent<Button>();
        btn.targetGraphic = img;
        btn.onClick.AddListener(() => { AudioManager.Instance?.PlayClick(); onClick(); });
        var label = Label(rt, text, Mathf.RoundToInt(size.y * 0.38f), Color.white);
        var lrt = label.rectTransform; lrt.anchorMin = Vector2.zero; lrt.anchorMax = Vector2.one; lrt.offsetMin = lrt.offsetMax = Vector2.zero;
        return btn;
    }

    RectTransform FullScreen(string name)
    {
        var rt = NewRect(name, canvas.transform);
        rt.anchorMin = Vector2.zero; rt.anchorMax = Vector2.one; rt.offsetMin = rt.offsetMax = Vector2.zero;
        var img = rt.gameObject.AddComponent<Image>();
        img.color = new Color(0.02f, 0.02f, 0.06f, 0.94f);
        return rt;
    }

    void BuildCanvas()
    {
        canvas = gameObject.AddComponent<Canvas>();
        canvas.renderMode = RenderMode.ScreenSpaceOverlay;
        canvas.sortingOrder = 10;
        var scaler = gameObject.AddComponent<CanvasScaler>();
        scaler.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
        scaler.referenceResolution = new Vector2(1080, 1920);
        scaler.matchWidthOrHeight = 0.5f;
        gameObject.AddComponent<GraphicRaycaster>();
        if (FindObjectOfType<UnityEngine.EventSystems.EventSystem>() == null)
        {
            var es = new GameObject("EventSystem");
            es.AddComponent<UnityEngine.EventSystems.EventSystem>();
            es.AddComponent<UnityEngine.EventSystems.StandaloneInputModule>();
        }
    }

    // ---------------- HUD ----------------
    void BuildHUD()
    {
        hudRoot = NewRect("HUD", canvas.transform).gameObject;
        var rt = hudRoot.GetComponent<RectTransform>();
        rt.anchorMin = Vector2.zero; rt.anchorMax = Vector2.one; rt.offsetMin = rt.offsetMax = Vector2.zero;

        // top-left stats box
        var box = Panel(hudRoot.transform, "StatsBox", new Color(0.05f, 0.05f, 0.15f, 0.75f));
        box.rectTransform.anchorMin = new Vector2(0f, 1f); box.rectTransform.anchorMax = new Vector2(0f, 1f);
        box.rectTransform.pivot = new Vector2(0f, 1f);
        box.rectTransform.anchoredPosition = new Vector2(30f, -30f);
        box.rectTransform.sizeDelta = new Vector2(330f, 190f);

        timerText = Label(box.transform, "00:00", 60, new Color(0f, 0.9f, 1f));
        timerText.rectTransform.anchorMin = new Vector2(0f, 1f); timerText.rectTransform.anchorMax = new Vector2(1f, 1f);
        timerText.rectTransform.pivot = new Vector2(0.5f, 1f); timerText.rectTransform.anchoredPosition = new Vector2(0f, -8f);
        timerText.rectTransform.sizeDelta = new Vector2(-20f, 66f);

        killsText = Label(box.transform, "0 kills", 30, new Color(1f, 0.3f, 1f));
        killsText.rectTransform.anchorMin = new Vector2(0f, 1f); killsText.rectTransform.anchorMax = new Vector2(1f, 1f);
        killsText.rectTransform.pivot = new Vector2(0.5f, 1f); killsText.rectTransform.anchoredPosition = new Vector2(0f, -76f);
        killsText.rectTransform.sizeDelta = new Vector2(-20f, 38f);

        coinsText = Label(box.transform, "0", 30, new Color(1f, 0.9f, 0f));
        coinsText.rectTransform.anchorMin = new Vector2(0f, 1f); coinsText.rectTransform.anchorMax = new Vector2(1f, 1f);
        coinsText.rectTransform.pivot = new Vector2(0.5f, 1f); coinsText.rectTransform.anchoredPosition = new Vector2(0f, -116f);
        coinsText.rectTransform.sizeDelta = new Vector2(-20f, 38f);

        // top-right bars box
        var bars = Panel(hudRoot.transform, "BarsBox", new Color(0.05f, 0.05f, 0.15f, 0.75f));
        bars.rectTransform.anchorMin = new Vector2(1f, 1f); bars.rectTransform.anchorMax = new Vector2(1f, 1f);
        bars.rectTransform.pivot = new Vector2(1f, 1f);
        bars.rectTransform.anchoredPosition = new Vector2(-30f, -30f);
        bars.rectTransform.sizeDelta = new Vector2(420f, 230f);

        hpText = Label(bars.transform, "100 / 100", 26, Color.white);
        hpText.rectTransform.anchorMin = new Vector2(0f, 1f); hpText.rectTransform.anchorMax = new Vector2(1f, 1f);
        hpText.rectTransform.pivot = new Vector2(0.5f, 1f); hpText.rectTransform.anchoredPosition = new Vector2(0f, -6f);
        hpText.rectTransform.sizeDelta = new Vector2(-20f, 32f);

        hpFill = Bar(bars.transform, -44f, new Color(1f, 0.18f, 0.33f), out hpBarLabel);
        xpFill = Bar(bars.transform, -84f, new Color(0f, 0.9f, 1f), out xpText);
        dashFill = Bar(bars.transform, -124f, new Color(0f, 1f, 0.6f), out dashBarLabel);
        levelText = Label(bars.transform, "LV 1", 26, new Color(1f, 0.9f, 0f));
        levelText.rectTransform.anchoredPosition = new Vector2(0f, -160f);
        levelText.rectTransform.anchorMin = new Vector2(0f, 1f); levelText.rectTransform.anchorMax = new Vector2(1f, 1f);
        levelText.rectTransform.pivot = new Vector2(0.5f, 1f);
        levelText.rectTransform.sizeDelta = new Vector2(-20f, 28f);

        // Boss bar
        var bossRoot = Panel(hudRoot.transform, "BossBar", new Color(0.05f, 0.05f, 0.15f, 0.75f));
        bossBarRoot = bossRoot.gameObject;
        bossRoot.rectTransform.anchorMin = new Vector2(0.5f, 1f); bossRoot.rectTransform.anchorMax = new Vector2(0.5f, 1f);
        bossRoot.rectTransform.pivot = new Vector2(0.5f, 1f);
        bossRoot.rectTransform.anchoredPosition = new Vector2(0f, -280f);
        bossRoot.rectTransform.sizeDelta = new Vector2(760f, 100f);
        var bt = Label(bossRoot.transform, "BOSS", 26, new Color(1f, 0.4f, 0.6f));
        bt.rectTransform.anchorMin = new Vector2(0f, 1f); bt.rectTransform.anchorMax = new Vector2(1f, 1f);
        bt.rectTransform.pivot = new Vector2(0.5f, 1f); bt.rectTransform.anchoredPosition = new Vector2(0f, -4f);
        bt.rectTransform.sizeDelta = new Vector2(-20f, 30f);
        bossFill = Bar(bossRoot.transform, -40f, new Color(1f, 0f, 0.3f), out bossBarLabel);
        bossBarRoot.SetActive(false);

        // Toast
        var toast = Panel(hudRoot.transform, "Toast", new Color(1f, 0f, 0.3f, 0.92f));
        toastRoot = toast.gameObject;
        toast.rectTransform.anchorMin = new Vector2(0.5f, 0.5f); toast.rectTransform.anchorMax = new Vector2(0.5f, 0.5f);
        toast.rectTransform.sizeDelta = new Vector2(760f, 100f);
        toast.rectTransform.anchoredPosition = new Vector2(0f, 300f);
        toastText = Label(toast.transform, "", 36, Color.white);
        Fit(toastText.rectTransform);
        toastRoot.SetActive(false);

        // Wave banner
        var wave = NewRect("WaveBanner", hudRoot.transform);
        waveRoot = wave.gameObject;
        wave.anchorMin = new Vector2(0.5f, 0.5f); wave.anchorMax = new Vector2(0.5f, 0.5f);
        wave.sizeDelta = new Vector2(900f, 160f);
        waveBannerText = Label(wave, "WAVE 1", 100, Color.white);
        Fit(waveBannerText.rectTransform);
        waveRoot.SetActive(false);

        // Pause button
        MakeButton(hudRoot.transform, "II", new Vector2(110f, 110f), new Color(0.1f, 0.1f, 0.3f, 0.9f),
            Vector2.zero, () => GameManager.Instance.Pause()).GetComponent<RectTransform>()
            .SetAnchor(new Vector2(0.5f, 1f), new Vector2(0f, -80f));

        // Dash button (mobile)
        var dashRt = NewRect("DashButton", hudRoot.transform);
        dashButton = dashRt.gameObject;
        dashRt.anchorMin = new Vector2(1f, 0f); dashRt.anchorMax = new Vector2(1f, 0f);
        dashRt.pivot = new Vector2(1f, 0f);
        dashRt.anchoredPosition = new Vector2(-50f, 50f);
        dashRt.sizeDelta = new Vector2(200f, 200f);
        var dashImg = dashRt.gameObject.AddComponent<Image>();
        dashImg.color = new Color(0f, 1f, 0.6f, 0.25f);
        var dashBtn = dashRt.gameObject.AddComponent<Button>();
        dashBtn.onClick.AddListener(() => PlayerController.Instance.TryDash());
        var dl = Label(dashRt, "DASH", 40, new Color(0f, 1f, 0.6f));
        Fit(dl.rectTransform);

        // Joystick
        var joyRt = NewRect("Joystick", hudRoot.transform);
        joystickRoot = joyRt.gameObject;
        joyRt.anchorMin = joystickRoot.transform.parent == null ? Vector2.zero : Vector2.zero;
        joyRt.anchorMin = Vector2.zero; joyRt.anchorMax = Vector2.zero;
        joyRt.pivot = new Vector2(0.5f, 0.5f);
        joyRt.sizeDelta = new Vector2(320f, 320f);
        joyRt.anchoredPosition = new Vector2(300f, 300f);
        var joyImg = joyRt.gameObject.AddComponent<Image>();
        joyImg.color = new Color(0f, 0.9f, 1f, 0.14f);
        joyImg.raycastTarget = true;   // must receive touches
        var knobRt = NewRect("Knob", joyRt);
        knobRt.sizeDelta = new Vector2(120f, 120f);
        knobRt.anchoredPosition = Vector2.zero;
        var knobImg = knobRt.gameObject.AddComponent<Image>();
        knobImg.color = new Color(0.3f, 0.9f, 1f, 0.75f);
        knobImg.raycastTarget = false;
        stickKnob = knobRt;
        var vj = joystickRoot.AddComponent<VirtualJoystick>();
        vj.Knob = stickKnob;
        vj.Area = joyRt;
        PlayerController.Instance.Joystick = vj;
        joystickRoot.SetActive(false);
    }

    Text hpBarLabel, dashBarLabel, bossBarLabel;

    Image Bar(Transform parent, float y, Color color, out Text label)
    {
        var back = Panel(parent, "BarBg", new Color(1f, 1f, 1f, 0.12f));
        back.rectTransform.anchorMin = new Vector2(0f, 1f); back.rectTransform.anchorMax = new Vector2(1f, 1f);
        back.rectTransform.pivot = new Vector2(0.5f, 1f);
        back.rectTransform.anchoredPosition = new Vector2(0f, y);
        back.rectTransform.sizeDelta = new Vector2(-30f, 28f);

        var fillRt = NewRect("Fill", back.transform);
        fillRt.anchorMin = new Vector2(0f, 0f); fillRt.anchorMax = new Vector2(1f, 1f);
        fillRt.pivot = new Vector2(0f, 0.5f);
        fillRt.offsetMin = new Vector2(2f, 2f); fillRt.offsetMax = new Vector2(-2f, -2f);
        var img = fillRt.gameObject.AddComponent<Image>();
        img.color = color;
        img.type = Image.Type.Filled; img.fillMethod = Image.FillMethod.Horizontal; img.fillAmount = 1f;

        label = Label(back.transform, "", 20, Color.white);
        Fit(label.rectTransform);
        return img;
    }

    static void Fit(RectTransform rt)
    {
        rt.anchorMin = Vector2.zero; rt.anchorMax = Vector2.one; rt.offsetMin = rt.offsetMax = Vector2.zero;
    }

    // ---------------- Menu ----------------
    void BuildMenu()
    {
        var root = FullScreen("MenuScreen"); menuScreen = root.gameObject;

        var title = Label(root, "NEON ARENA\nSURVIVORS", 110, new Color(0f, 0.9f, 1f));
        title.fontStyle = FontStyle.Bold;
        title.rectTransform.anchorMin = new Vector2(0.5f, 1f); title.rectTransform.anchorMax = new Vector2(0.5f, 1f);
        title.rectTransform.pivot = new Vector2(0.5f, 1f);
        title.rectTransform.anchoredPosition = new Vector2(0f, -220f);
        title.rectTransform.sizeDelta = new Vector2(1000f, 300f);

        var sub = Label(root, "Survive the neon horde. Weapons fire automatically — just move, dash, collect XP and build the ultimate survivor.", 34, new Color(0.72f, 0.78f, 1f));
        sub.rectTransform.anchorMin = new Vector2(0.5f, 1f); sub.rectTransform.anchorMax = new Vector2(0.5f, 1f);
        sub.rectTransform.pivot = new Vector2(0.5f, 1f);
        sub.rectTransform.anchoredPosition = new Vector2(0f, -520f);
        sub.rectTransform.sizeDelta = new Vector2(880f, 160f);

        menuCoins = Label(root, "0 coins", 44, new Color(1f, 0.9f, 0f));
        menuCoins.rectTransform.anchorMin = new Vector2(0.5f, 1f); menuCoins.rectTransform.anchorMax = new Vector2(0.5f, 1f);
        menuCoins.rectTransform.pivot = new Vector2(0.5f, 1f);
        menuCoins.rectTransform.anchoredPosition = new Vector2(0f, -660f);
        menuCoins.rectTransform.sizeDelta = new Vector2(600f, 60f);

        MakeButton(root, "PLAY", new Vector2(600f, 150f), new Color(0f, 0.7f, 1f), new Vector2(0f, -800f), () => StartRun())
            .GetComponent<RectTransform>().SetAnchor(new Vector2(0.5f, 1f), new Vector2(0f, -800f));

        MakeButton(root, "HEROES", new Vector2(280f, 110f), new Color(0.15f, 0.15f, 0.35f), new Vector2(-300f, -1000f), () => ToggleHeroes())
            .GetComponent<RectTransform>().SetAnchor(new Vector2(0.5f, 1f), new Vector2(-300f, -1000f));
        MakeButton(root, "SHOP", new Vector2(280f, 110f), new Color(0.15f, 0.15f, 0.35f), new Vector2(300f, -1000f), () => ToggleShop())
            .GetComponent<RectTransform>().SetAnchor(new Vector2(0.5f, 1f), new Vector2(300f, -1000f));
        MakeButton(root, "SOUND", new Vector2(280f, 110f), new Color(0.15f, 0.15f, 0.35f), new Vector2(0f, -1140f), () => ToggleSound())
            .GetComponent<RectTransform>().SetAnchor(new Vector2(0.5f, 1f), new Vector2(0f, -1140f));

        bestText = Label(root, "", 34, new Color(1f, 0.9f, 0f));
        bestText.rectTransform.anchorMin = new Vector2(0.5f, 0f); bestText.rectTransform.anchorMax = new Vector2(0.5f, 0f);
        bestText.rectTransform.pivot = new Vector2(0.5f, 0f);
        bestText.rectTransform.anchoredPosition = new Vector2(0f, 70f);
        bestText.rectTransform.sizeDelta = new Vector2(900f, 60f);

        var ver = Label(root, "Unity MVP v1.0 — Android Build", 26, new Color(0.55f, 0.6f, 0.8f));
        ver.rectTransform.anchorMin = new Vector2(0.5f, 0f); ver.rectTransform.anchorMax = new Vector2(0.5f, 0f);
        ver.rectTransform.pivot = new Vector2(0.5f, 0f);
        ver.rectTransform.anchoredPosition = new Vector2(0f, 30f);
        ver.rectTransform.sizeDelta = new Vector2(900f, 40f);
    }

    GameObject BuildSubPanel(string name, string title)
    {
        var root = Panel(menuScreen.transform, name, new Color(0.04f, 0.04f, 0.14f, 0.98f));
        root.rectTransform.anchorMin = new Vector2(0.5f, 0.5f); root.rectTransform.anchorMax = new Vector2(0.5f, 0.5f);
        root.rectTransform.sizeDelta = new Vector2(1000f, 700f);
        var t = Label(root.transform, title, 44, new Color(0f, 0.9f, 1f));
        t.rectTransform.anchorMin = new Vector2(0f, 1f); t.rectTransform.anchorMax = new Vector2(1f, 1f);
        t.rectTransform.pivot = new Vector2(0.5f, 1f); t.rectTransform.anchoredPosition = new Vector2(0f, -10f);
        t.rectTransform.sizeDelta = new Vector2(-20f, 60f);
        root.gameObject.SetActive(false);
        return root.gameObject;
    }

    void ToggleHeroes()
    {
        if (heroesPanelCache.Count == 0)
        {
            var panel = BuildSubPanel("HeroesPanel", "CHOOSE YOUR HERO");
            heroesPanelCache.Add(panel);
            heroesGrid = panel.transform;
            string[] ids = { "nova", "blaze", "titan" };
            string[] names = { "NOVA", "BLAZE", "TITAN" };
            string[] descs = { "Balanced survivor", "Fast & deadly\n+20% damage", "Slow tank\n+50 HP, +armor" };
            for (int i = 0; i < 3; i++)
            {
                int idx = i;
                var card = Panel(panel.transform, "Hero_" + ids[i], new Color(1f, 1f, 1f, 0.07f));
                card.rectTransform.anchorMin = new Vector2(0f, 1f); card.rectTransform.anchorMax = new Vector2(0f, 1f);
                card.rectTransform.pivot = new Vector2(0f, 1f);
                card.rectTransform.anchoredPosition = new Vector2(25f + i * 320f, -90f);
                card.rectTransform.sizeDelta = new Vector2(300f, 400f);
                var nm = Label(card.transform, names[i], 40, new Color(0f, 0.9f, 1f));
                nm.rectTransform.anchorMin = new Vector2(0f, 1f); nm.rectTransform.anchorMax = new Vector2(1f, 1f);
                nm.rectTransform.pivot = new Vector2(0.5f, 1f); nm.rectTransform.anchoredPosition = new Vector2(0f, -20f);
                nm.rectTransform.sizeDelta = new Vector2(-10f, 60f);
                var ds = Label(card.transform, descs[i], 26, new Color(0.75f, 0.8f, 1f));
                ds.rectTransform.anchorMin = new Vector2(0f, 1f); ds.rectTransform.anchorMax = new Vector2(1f, 0.6f);
                ds.rectTransform.offsetMin = new Vector2(10f, 0f); ds.rectTransform.offsetMax = new Vector2(-10f, -90f);
                MakeButton(card.transform, "SELECT", new Vector2(220f, 80f), new Color(0f, 0.6f, 1f), Vector2.zero,
                    () => { SaveSystem.HeroId = ids[idx]; selectedHero = ids[idx]; RefreshMenu(); panel.SetActive(false); })
                    .GetComponent<RectTransform>().SetAnchor(new Vector2(0.5f, 0f), new Vector2(0f, 25f));
            }
            MakeButton(panel.transform, "CLOSE", new Vector2(240f, 90f), new Color(0.3f, 0.1f, 0.2f), Vector2.zero,
                () => panel.SetActive(false))
                .GetComponent<RectTransform>().SetAnchor(new Vector2(0.5f, 0f), new Vector2(0f, 20f));
        }
        heroesPanelCache[0].SetActive(!heroesPanelCache[0].activeSelf);
    }

    Transform heroesGrid;
    void ToggleShop()
    {
        if (shopGrid == null)
        {
            var panel = BuildSubPanel("ShopPanel", "PERMANENT UPGRADES");
            shopGrid = panel.transform;
            shopCoinsText = Label(panel.transform, "", 34, new Color(1f, 0.9f, 0f));
            shopCoinsText.rectTransform.anchorMin = new Vector2(0f, 1f); shopCoinsText.rectTransform.anchorMax = new Vector2(1f, 1f);
            shopCoinsText.rectTransform.pivot = new Vector2(0.5f, 1f); shopCoinsText.rectTransform.anchoredPosition = new Vector2(0f, -70f);
            shopCoinsText.rectTransform.sizeDelta = new Vector2(-20f, 44f);
            string[] ids = { "vit", "swift", "power", "magnet" };
            string[] names = { "VITALITY", "SWIFT", "POWER", "MAGNET" };
            for (int i = 0; i < 4; i++)
            {
                string id = ids[i];
                var card = Panel(panel.transform, "Shop_" + id, new Color(1f, 1f, 1f, 0.07f));
                card.rectTransform.anchorMin = new Vector2(0f, 1f); card.rectTransform.anchorMax = new Vector2(0f, 1f);
                card.rectTransform.pivot = new Vector2(0f, 1f);
                card.rectTransform.anchoredPosition = new Vector2(25f + i * 240f, -140f);
                card.rectTransform.sizeDelta = new Vector2(225f, 300f);
                var nm = Label(card.transform, names[i], 32, new Color(0f, 0.9f, 1f));
                nm.rectTransform.anchorMin = new Vector2(0f, 1f); nm.rectTransform.anchorMax = new Vector2(1f, 1f);
                nm.rectTransform.pivot = new Vector2(0.5f, 1f); nm.rectTransform.anchoredPosition = new Vector2(0f, -15f);
                nm.rectTransform.sizeDelta = new Vector2(-10f, 45f);
                var lvlText = Label(card.transform, "", 26, Color.white);
                lvlText.rectTransform.anchorMin = new Vector2(0f, 0.55f); lvlText.rectTransform.anchorMax = new Vector2(1f, 0.55f);
                lvlText.rectTransform.sizeDelta = new Vector2(-10f, 40f);
                MakeButton(card.transform, "BUY", new Vector2(180f, 80f), new Color(1f, 0.55f, 0f), Vector2.zero,
                    () => BuyShopItem(id)).GetComponent<RectTransform>().SetAnchor(new Vector2(0.5f, 0f), new Vector2(0f, 25f));
                // store reference via closure refresh
                lvlText.gameObject.name = "Lvl_" + id;
            }
            MakeButton(panel.transform, "CLOSE", new Vector2(240f, 90f), new Color(0.3f, 0.1f, 0.2f), Vector2.zero,
                () => panel.SetActive(false))
                .GetComponent<RectTransform>().SetAnchor(new Vector2(0.5f, 0f), new Vector2(0f, 20f));
        }
        else
        {
            var p = shopGrid.gameObject;
            p.SetActive(!p.activeSelf);
        }
        RefreshShop();
    }

    int ShopCost(string id, int lvl)
    {
        if (id == "vit" || id == "swift") return 50 + lvl * 40;
        if (id == "power") return 60 + lvl * 50;
        return 40 + lvl * 30;
    }

    void BuyShopItem(string id)
    {
        int lvl = SaveSystem.ShopLevel(id);
        if (lvl >= 10) return;
        int cost = ShopCost(id, lvl);
        if (SaveSystem.Coins < cost) { ShowToast("NOT ENOUGH COINS"); return; }
        SaveSystem.Coins -= cost;
        SaveSystem.SetShopLevel(id, lvl + 1);
        AudioManager.Instance?.PlayCoin();
        RefreshMenu();
    }

    void RefreshShop()
    {
        if (shopGrid == null) return;
        if (shopCoinsText != null) shopCoinsText.text = SaveSystem.Coins + " COINS";
        foreach (var id in new[] { "vit", "swift", "power", "magnet" })
        {
            var t = shopGrid.Find("Shop_" + id + "/Lvl_" + id)?.GetComponent<Text>();
            if (t != null) t.text = "LV " + SaveSystem.ShopLevel(id) + " / 10";
        }
    }

    void ToggleSound()
    {
        SaveSystem.SoundOn = !SaveSystem.SoundOn;
        AudioManager.Instance?.SetMuted(!SaveSystem.SoundOn);
        RefreshMenu();
    }

    public void RefreshMenu()
    {
        if (menuCoins != null) menuCoins.text = SaveSystem.Coins + " COINS";
        if (bestText != null)
            bestText.text = SaveSystem.BestScore > 0
                ? $"BEST: {Mathf.FloorToInt(SaveSystem.BestTime / 60f)}:{Mathf.FloorToInt(SaveSystem.BestTime % 60f):00} • {SaveSystem.BestKills} kills • {SaveSystem.BestScore} pts"
                : "";
        RefreshShop();
    }

    // ---------------- Level up ----------------
    void BuildLevelUp()
    {
        var root = FullScreen("LevelUpScreen"); levelUpScreen = root.gameObject;
        levelUpTitle = Label(root, "LEVEL UP!", 90, new Color(0f, 0.9f, 1f));
        levelUpTitle.rectTransform.anchorMin = new Vector2(0.5f, 1f); levelUpTitle.rectTransform.anchorMax = new Vector2(0.5f, 1f);
        levelUpTitle.rectTransform.pivot = new Vector2(0.5f, 1f);
        levelUpTitle.rectTransform.anchoredPosition = new Vector2(0f, -230f);
        levelUpTitle.rectTransform.sizeDelta = new Vector2(1000f, 120f);

        var sub = Label(root, "CHOOSE ONE UPGRADE", 34, new Color(0.7f, 0.78f, 1f));
        sub.rectTransform.anchorMin = new Vector2(0.5f, 1f); sub.rectTransform.anchorMax = new Vector2(0.5f, 1f);
        sub.rectTransform.pivot = new Vector2(0.5f, 1f);
        sub.rectTransform.anchoredPosition = new Vector2(0f, -360f);
        sub.rectTransform.sizeDelta = new Vector2(900f, 60f);

        var cardsRt = NewRect("Cards", root);
        cardsRoot = cardsRt;
        cardsRt.anchorMin = new Vector2(0.5f, 0.5f); cardsRt.anchorMax = new Vector2(0.5f, 0.5f);
        cardsRt.sizeDelta = new Vector2(1000f, 900f);
        levelUpScreen.SetActive(false);
    }

    public void ShowUpgradeCards(string title, List<UpgradeSystem.UpgradeDef> cards, System.Action<UpgradeSystem.UpgradeDef> onPick)
    {
        levelUpTitle.text = title;
        foreach (Transform c in cardsRoot) Destroy(c.gameObject);
        levelUpScreen.SetActive(true);
        hudRoot.SetActive(false);

        if (cards.Count == 0)
        {
            MakeButton(cardsRoot, "MAXED OUT — CONTINUE", new Vector2(760f, 140f), new Color(0f, 0.6f, 1f), Vector2.zero,
                () => CloseLevelUp()).GetComponent<RectTransform>().SetAnchor(new Vector2(0.5f, 0.5f), Vector2.zero);
            return;
        }

        for (int i = 0; i < cards.Count; i++)
        {
            var u = cards[i];
            var card = Panel(cardsRoot, "Card" + i, new Color(0.08f, 0.08f, 0.22f, 1f));
            card.rectTransform.anchorMin = new Vector2(0f, 1f); card.rectTransform.anchorMax = new Vector2(0f, 1f);
            card.rectTransform.pivot = new Vector2(0f, 1f);
            card.rectTransform.anchoredPosition = new Vector2(20f, -80f - i * 280f);
            card.rectTransform.sizeDelta = new Vector2(960f, 250f);

            var icon = Label(card.transform, u.Icon, 80, Color.white, TextAnchor.MiddleLeft);
            icon.rectTransform.anchorMin = new Vector2(0f, 0f); icon.rectTransform.anchorMax = new Vector2(0f, 1f);
            icon.rectTransform.pivot = new Vector2(0f, 0.5f);
            icon.rectTransform.anchoredPosition = new Vector2(20f, 0f);
            icon.rectTransform.sizeDelta = new Vector2(130f, 0f);

            var nm = Label(card.transform, u.Name, 44, new Color(0f, 0.9f, 1f), TextAnchor.MiddleLeft);
            nm.rectTransform.anchorMin = new Vector2(0f, 0.5f); nm.rectTransform.anchorMax = new Vector2(1f, 1f);
            nm.rectTransform.offsetMin = new Vector2(160f, 0f); nm.rectTransform.offsetMax = new Vector2(-20f, -20f);

            var ds = Label(card.transform, u.Desc, 30, new Color(0.75f, 0.82f, 1f), TextAnchor.UpperLeft);
            ds.rectTransform.anchorMin = new Vector2(0f, 0f); ds.rectTransform.anchorMax = new Vector2(1f, 0.5f);
            ds.rectTransform.offsetMin = new Vector2(160f, 20f); ds.rectTransform.offsetMax = new Vector2(-20f, 0f);

            var btn = card.gameObject.AddComponent<Button>();
            btn.targetGraphic = card;
            btn.onClick.AddListener(() =>
            {
                AudioManager.Instance?.PlayLevelUp();
                onPick(u);
                CloseLevelUp();
            });
        }
    }

    void CloseLevelUp()
    {
        levelUpScreen.SetActive(false);
        hudRoot.SetActive(true);
        GameManager.Instance.ResumeFromLevelUp();
    }

    // ---------------- Pause ----------------
    void BuildPause()
    {
        var root = FullScreen("PauseScreen"); pauseScreen = root.gameObject;
        var t = Label(root, "PAUSED", 100, new Color(0f, 0.9f, 1f));
        t.rectTransform.anchorMin = new Vector2(0.5f, 1f); t.rectTransform.anchorMax = new Vector2(0.5f, 1f);
        t.rectTransform.pivot = new Vector2(0.5f, 1f); t.rectTransform.anchoredPosition = new Vector2(0f, -400f);
        t.rectTransform.sizeDelta = new Vector2(900f, 140f);

        MakeButton(root, "RESUME", new Vector2(620f, 140f), new Color(0f, 0.6f, 1f), Vector2.zero, () => GameManager.Instance.Resume())
            .GetComponent<RectTransform>().SetAnchor(new Vector2(0.5f, 0.5f), new Vector2(0f, 120f));
        MakeButton(root, "RESTART", new Vector2(620f, 140f), new Color(0.2f, 0.2f, 0.4f), Vector2.zero, () => GameBootstrap.Instance.RestartRun())
            .GetComponent<RectTransform>().SetAnchor(new Vector2(0.5f, 0.5f), new Vector2(0f, -40f));
        MakeButton(root, "MAIN MENU", new Vector2(620f, 140f), new Color(0.3f, 0.1f, 0.2f), Vector2.zero, () => GameBootstrap.Instance.QuitToMenu())
            .GetComponent<RectTransform>().SetAnchor(new Vector2(0.5f, 0.5f), new Vector2(0f, -200f));
        pauseScreen.SetActive(false);
    }

    // ---------------- Revive ----------------
    void BuildRevive()
    {
        var root = FullScreen("ReviveScreen"); reviveScreen = root.gameObject;
        var t = Label(root, "YOU DIED!", 100, new Color(1f, 0.2f, 0.35f));
        t.rectTransform.anchorMin = new Vector2(0.5f, 1f); t.rectTransform.anchorMax = new Vector2(0.5f, 1f);
        t.rectTransform.pivot = new Vector2(0.5f, 1f); t.rectTransform.anchoredPosition = new Vector2(0f, -400f);
        t.rectTransform.sizeDelta = new Vector2(900f, 140f);

        reviveTimerText = Label(root, "5", 70, new Color(1f, 0.9f, 0f));
        reviveTimerText.rectTransform.anchorMin = new Vector2(0.5f, 0.5f); reviveTimerText.rectTransform.anchorMax = new Vector2(0.5f, 0.5f);
        reviveTimerText.rectTransform.anchoredPosition = new Vector2(0f, 100f);
        reviveTimerText.rectTransform.sizeDelta = new Vector2(600f, 100f);

        MakeButton(root, "REVIVE (FREE)", new Vector2(700f, 160f), new Color(1f, 0.6f, 0f), Vector2.zero, () => DoRevive())
            .GetComponent<RectTransform>().SetAnchor(new Vector2(0.5f, 0.5f), new Vector2(0f, -60f));
        MakeButton(root, "GIVE UP", new Vector2(500f, 120f), new Color(0.2f, 0.2f, 0.4f), Vector2.zero, () => { reviveScreen.SetActive(false); GameManager.Instance.GameOver(); })
            .GetComponent<RectTransform>().SetAnchor(new Vector2(0.5f, 0.5f), new Vector2(0f, -260f));
        reviveScreen.SetActive(false);
    }

    void DoRevive()
    {
        reviveScreen.SetActive(false);
        PlayerController.Instance.Revive();
        foreach (var e in new List<Enemy>(EnemySpawner.Instance.Enemies))
            if (e != null && Vector3.Distance(e.transform.position, PlayerController.Instance.transform.position) < 8f)
                e.TakeDamage(9999f);
        AudioManager.Instance?.PlayLevelUp();
        hudRoot.SetActive(true);
        GameManager.Instance.ResumeFromLevelUp();
        ShowToast("REVIVED!");
    }

    // ---------------- Game over ----------------
    void BuildGameOver()
    {
        var root = FullScreen("GameOverScreen"); gameOverScreen = root.gameObject;
        var t = Label(root, "GAME OVER", 110, new Color(1f, 0.2f, 0.35f));
        t.rectTransform.anchorMin = new Vector2(0.5f, 1f); t.rectTransform.anchorMax = new Vector2(0.5f, 1f);
        t.rectTransform.pivot = new Vector2(0.5f, 1f); t.rectTransform.anchoredPosition = new Vector2(0f, -300f);
        t.rectTransform.sizeDelta = new Vector2(1000f, 160f);

        string[] labels = { "TIME", "KILLS", "LEVEL", "COINS", "SCORE" };
        finalTime = StatRow(root, labels[0], -560f);
        finalKills = StatRow(root, labels[1], -660f);
        finalLevel = StatRow(root, labels[2], -760f);
        finalCoins = StatRow(root, labels[3], -860f);
        finalScore = StatRow(root, labels[4], -960f);

        MakeButton(root, "PLAY AGAIN", new Vector2(640f, 150f), new Color(0f, 0.7f, 1f), Vector2.zero, () => GameBootstrap.Instance.RestartRun())
            .GetComponent<RectTransform>().SetAnchor(new Vector2(0.5f, 0f), new Vector2(0f, 320f));
        MakeButton(root, "MAIN MENU", new Vector2(640f, 130f), new Color(0.2f, 0.2f, 0.4f), Vector2.zero, () => GameBootstrap.Instance.QuitToMenu())
            .GetComponent<RectTransform>().SetAnchor(new Vector2(0.5f, 0f), new Vector2(0f, 150f));
        gameOverScreen.SetActive(false);
    }

    Text StatRow(Transform parent, string label, float y)
    {
        var l = Label(parent, label, 36, new Color(0.7f, 0.78f, 1f), TextAnchor.MiddleLeft);
        l.rectTransform.anchorMin = new Vector2(0.5f, 1f); l.rectTransform.anchorMax = new Vector2(0.5f, 1f);
        l.rectTransform.pivot = new Vector2(0f, 1f);
        l.rectTransform.anchoredPosition = new Vector2(-260f, y);
        l.rectTransform.sizeDelta = new Vector2(300f, 60f);
        var v = Label(parent, "0", 48, new Color(0f, 0.9f, 1f), TextAnchor.MiddleRight);
        v.rectTransform.anchorMin = new Vector2(0.5f, 1f); v.rectTransform.anchorMax = new Vector2(0.5f, 1f);
        v.rectTransform.pivot = new Vector2(1f, 1f);
        v.rectTransform.anchoredPosition = new Vector2(280f, y);
        v.rectTransform.sizeDelta = new Vector2(300f, 60f);
        return v;
    }

    // ---------------- State handling ----------------
    public void StartRun() => GameBootstrap.Instance.StartRun();

    void OnStateChanged(GameManager.State s)
    {
        menuScreen.SetActive(s == GameManager.State.Menu);
        hudRoot.SetActive(s == GameManager.State.Playing);
        pauseScreen.SetActive(s == GameManager.State.Paused);
        reviveScreen.SetActive(s == GameManager.State.Revive);
        gameOverScreen.SetActive(s == GameManager.State.GameOver);
        if (s == GameManager.State.Menu) { RefreshMenu(); levelUpScreen.SetActive(false); }
        if (s == GameManager.State.GameOver)
        {
            finalTime.text = $"{(int)(GameManager.Instance.RunTime / 60f)}:{Mathf.FloorToInt(GameManager.Instance.RunTime % 60f):00}";
            finalKills.text = GameManager.Instance.Kills.ToString();
            finalLevel.text = PlayerController.Instance.Level.ToString();
            finalCoins.text = "+" + GameManager.Instance.LastEarnedCoins;
            finalScore.text = GameManager.Instance.FinalScore.ToString();
        }
        if (s == GameManager.State.Revive) { reviveCountdown = 5f; }
    }

    void Update()
    {
        var st = GameManager.Instance.CurrentState;
        if (st == GameManager.State.Playing)
        {
            RefreshHUD();
            dashButton.SetActive(Application.isMobilePlatform);
            joystickRoot.SetActive(Application.isMobilePlatform);
        }
        if (st == GameManager.State.Revive)
        {
            reviveCountdown -= Time.unscaledDeltaTime;
            reviveTimerText.text = Mathf.CeilToInt(Mathf.Max(0f, reviveCountdown)) + "s";
            if (reviveCountdown <= 0f) { reviveScreen.SetActive(false); GameManager.Instance.GameOver(); }
        }
        if (toastTimer > 0f) { toastTimer -= Time.unscaledDeltaTime; if (toastTimer <= 0f) toastRoot.SetActive(false); }
        if (waveTimer > 0f) { waveTimer -= Time.unscaledDeltaTime; if (waveTimer <= 0f) waveRoot.SetActive(false); }
    }

    float toastTimer, waveTimer;

    public void ShowToast(string msg)
    {
        toastText.text = msg;
        toastRoot.SetActive(true);
        toastTimer = 2.2f;
    }

    public void ShowWaveBanner(int wave)
    {
        waveBannerText.text = "WAVE " + wave;
        waveRoot.SetActive(true);
        waveTimer = 1.4f;
    }

    public void SetBossBarVisible(bool v) => bossBarRoot.SetActive(v);

    void RefreshHUD()
    {
        var p = PlayerController.Instance;
        if (p == null) return;
        timerText.text = $"{(int)(GameManager.Instance.RunTime / 60f)}:{Mathf.FloorToInt(GameManager.Instance.RunTime % 60f):00}";
        killsText.text = GameManager.Instance.Kills + " KILLS";
        coinsText.text = GameManager.Instance.CoinsRun.ToString();
        hpText.text = Mathf.CeilToInt(p.Hp) + " / " + Mathf.RoundToInt(p.maxHp);
        hpFill.fillAmount = Mathf.Clamp01(p.Hp / p.maxHp);
        xpFill.fillAmount = Mathf.Clamp01((float)p.Xp / Mathf.Max(1, p.XpNext));
        levelText.text = "LV " + p.Level;
        dashFill.fillAmount = p.DashReady01;
        var boss = EnemySpawner.Instance?.BossRef;
        if (boss != null) bossFill.fillAmount = Mathf.Clamp01(boss.Hp / boss.MaxHp);
    }
}

public static class RectTransformExt
{
    public static RectTransform SetAnchor(this RectTransform rt, Vector2 anchor, Vector2 pos)
    {
        rt.anchorMin = anchor; rt.anchorMax = anchor;
        rt.anchoredPosition = pos;
        return rt;
    }
}
