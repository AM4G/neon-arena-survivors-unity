using System;
using System.Collections.Generic;
using UnityEngine;

/// <summary>
/// Upgrade pool + random 3-card selection. Mirrors HTML MVP balance.
/// </summary>
public class UpgradeSystem : MonoBehaviour
{
    public static UpgradeSystem Instance { get; private set; }
    void Awake() { Instance = this; }

    [Serializable]
    public class UpgradeDef
    {
        public string Id, Icon, Name, Desc;
        public int Max;
        public Func<bool> CanOffer;
        public Action Apply;
    }

    readonly Dictionary<string, int> taken = new Dictionary<string, int>();
    List<UpgradeDef> pool;

    void BuildPool()
    {
        var p = PlayerController.Instance;
        pool = new List<UpgradeDef>
        {
            new UpgradeDef{Id="bolt_dmg",Icon="🔫",Name="Magic Bolt+",Desc="+40% bolt damage",Max=5,CanOffer=()=>p.BoltLevel>0,Apply=()=>p.BoltLevel++},
            new UpgradeDef{Id="bolt_cnt",Icon="✨",Name="Split Bolt",Desc="+1 projectile per volley",Max=3,CanOffer=()=>p.BoltLevel>0,Apply=()=>p.BoltLevel++},
            new UpgradeDef{Id="orbit_new",Icon="🌀",Name="Orbit Blades",Desc="Unlock: blades orbit you",Max=1,CanOffer=()=>p.OrbitLevel==0,Apply=()=>p.OrbitLevel=1},
            new UpgradeDef{Id="orbit_up",Icon="🌀",Name="Orbit Blades+",Desc="+1 blade, +damage",Max=5,CanOffer=()=>p.OrbitLevel>0,Apply=()=>p.OrbitLevel++},
            new UpgradeDef{Id="nova_new",Icon="💥",Name="Nova Pulse",Desc="Unlock: shockwave pulse",Max=1,CanOffer=()=>p.NovaLevel==0,Apply=()=>p.NovaLevel=1},
            new UpgradeDef{Id="nova_up",Icon="💥",Name="Nova Pulse+",Desc="+damage, +radius",Max=5,CanOffer=()=>p.NovaLevel>0,Apply=()=>p.NovaLevel++},
            new UpgradeDef{Id="light_new",Icon="⚡",Name="Chain Lightning",Desc="Unlock: chain lightning",Max=1,CanOffer=()=>p.LightningLevel==0,Apply=()=>p.LightningLevel=1},
            new UpgradeDef{Id="light_up",Icon="⚡",Name="Chain Lightning+",Desc="+1 chain, +damage",Max=5,CanOffer=()=>p.LightningLevel>0,Apply=()=>p.LightningLevel++},
            new UpgradeDef{Id="hp",Icon="❤️",Name="Vitality",Desc="+25 Max HP, heal 25",Max=8,CanOffer=()=>true,Apply=()=>{p.maxHp+=25f;p.Heal(25f);}},
            new UpgradeDef{Id="speed",Icon="👟",Name="Swift Boots",Desc="+12% speed",Max=5,CanOffer=()=>true,Apply=()=>p.moveSpeed*=1.12f},
            new UpgradeDef{Id="magnet",Icon="🧲",Name="Magnet Core",Desc="+60% pickup radius",Max=5,CanOffer=()=>true,Apply=()=>p.magnetRadius*=1.6f},
            new UpgradeDef{Id="armor",Icon="🛡️",Name="Nano Armor",Desc="+3 armor",Max=5,CanOffer=()=>true,Apply=()=>p.armor+=3f},
            new UpgradeDef{Id="regen",Icon="💚",Name="Regeneration",Desc="+0.6 HP/sec",Max=5,CanOffer=()=>true,Apply=()=>p.regen+=0.6f},
            new UpgradeDef{Id="dmg",Icon="⚔️",Name="Overcharge",Desc="+15% all damage",Max=6,CanOffer=()=>true,Apply=()=>p.damageMultiplier*=1.15f},
            new UpgradeDef{Id="heal",Icon="🍖",Name="Emergency Ration",Desc="Heal 40 HP now",Max=99,CanOffer=()=>p.Hp<p.maxHp,Apply=()=>p.Heal(40f)},
        };
    }

    public List<UpgradeDef> RollThree()
    {
        BuildPool();
        var avail = new List<UpgradeDef>();
        foreach (var u in pool)
        {
            int t = taken.TryGetValue(u.Id, out var v) ? v : 0;
            if (t < u.Max && u.CanOffer()) avail.Add(u);
        }
        // Shuffle
        for (int i = avail.Count - 1; i > 0; i--) { int j = UnityEngine.Random.Range(0, i + 1); var tmp = avail[i]; avail[i] = avail[j]; avail[j] = tmp; }
        if (avail.Count > 3) avail.RemoveRange(3, avail.Count - 3);
        return avail;
    }

    public void Apply(UpgradeDef u)
    {
        u.Apply();
        taken[u.Id] = (taken.TryGetValue(u.Id, out var v) ? v : 0) + 1;
    }

    public void ResetRun() => taken.Clear();

    public void OpenLevelUp()
    {
        GameManager.Instance.ShowLevelUp();
        UIManager.Instance?.ShowUpgradeCards("LEVEL UP!", RollThree(), Apply);
    }

    public void OpenChest()
    {
        GameManager.Instance.ShowLevelUp();
        UIManager.Instance?.ShowUpgradeCards("🎁 CHEST REWARD!", RollThree(), Apply);
    }
}
