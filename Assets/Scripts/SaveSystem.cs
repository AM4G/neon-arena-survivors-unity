using UnityEngine;

/// <summary>
/// Persistent meta progression: coins, hero, shop, best score, sound.
/// Uses PlayerPrefs (works on Android without extra setup).
/// </summary>
public static class SaveSystem
{
    const string K_COINS = "nas_coins";
    const string K_HERO = "nas_hero";
    const string K_BEST_SCORE = "nas_best_score";
    const string K_BEST_TIME = "nas_best_time";
    const string K_BEST_KILLS = "nas_best_kills";
    const string K_SOUND = "nas_sound";

    public static int Coins { get => PlayerPrefs.GetInt(K_COINS, 0); set { PlayerPrefs.SetInt(K_COINS, value); PlayerPrefs.Save(); } }
    public static string HeroId { get => PlayerPrefs.GetString(K_HERO, "nova"); set { PlayerPrefs.SetString(K_HERO, value); PlayerPrefs.Save(); } }
    public static int BestScore { get => PlayerPrefs.GetInt(K_BEST_SCORE, 0); set { PlayerPrefs.SetInt(K_BEST_SCORE, value); PlayerPrefs.Save(); } }
    public static float BestTime { get => PlayerPrefs.GetFloat(K_BEST_TIME, 0f); set { PlayerPrefs.SetFloat(K_BEST_TIME, value); PlayerPrefs.Save(); } }
    public static int BestKills { get => PlayerPrefs.GetInt(K_BEST_KILLS, 0); set { PlayerPrefs.SetInt(K_BEST_KILLS, value); PlayerPrefs.Save(); } }
    public static bool SoundOn { get => PlayerPrefs.GetInt(K_SOUND, 1) == 1; set { PlayerPrefs.SetInt(K_SOUND, value ? 1 : 0); PlayerPrefs.Save(); } }

    public static int ShopLevel(string id) => PlayerPrefs.GetInt("nas_shop_" + id, 0);
    public static void SetShopLevel(string id, int lvl) { PlayerPrefs.SetInt("nas_shop_" + id, lvl); PlayerPrefs.Save(); }
    public static void AddCoins(int amount) => Coins = Coins + amount;
}
