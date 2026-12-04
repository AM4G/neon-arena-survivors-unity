using System;
using UnityEngine;

/// <summary>
/// Central game state machine + run stats + coins/revive logic.
/// Singleton, created by GameBootstrap.
/// </summary>
public class GameManager : MonoBehaviour
{
    public static GameManager Instance { get; private set; }

    public enum State { Menu, Playing, LevelUp, Paused, Revive, GameOver }
    public State CurrentState { get; private set; } = State.Menu;

    public float RunTime { get; private set; }
    public int Kills { get; private set; }
    public int Score { get; private set; }
    public int CoinsRun { get; private set; }
    public int Wave { get; private set; } = 1;
    public bool RevivedThisRun { get; private set; }

    public event Action<State> OnStateChanged;
    public event Action OnStatsChanged;

    void Awake()
    {
        if (Instance != null && Instance != this) { Destroy(gameObject); return; }
        Instance = this;
    }

    public void StartRun()
    {
        RunTime = 0; Kills = 0; Score = 0; CoinsRun = 0; Wave = 1; RevivedThisRun = false;
        SetState(State.Playing);
        OnStatsChanged?.Invoke();
    }

    public void AddKill(int scoreValue, int coins)
    {
        Kills++; Score += scoreValue; CoinsRun += coins;
        OnStatsChanged?.Invoke();
    }

    public void AddScore(int v) { Score += v; }
    public void SetWave(int w) { Wave = w; OnStatsChanged?.Invoke(); }
    public void MarkRevived() => RevivedThisRun = true;

    public void Pause() { if (CurrentState == State.Playing) SetState(State.Paused); }
    public void Resume() { if (CurrentState == State.Paused) SetState(State.Playing); }
    public void ShowLevelUp() => SetState(State.LevelUp);
    public void ResumeFromLevelUp() => SetState(State.Playing);
    public void ShowRevive() => SetState(State.Revive);
    public void QuitToMenu() { BankCoins(); SetState(State.Menu); }

    public void GameOver()
    {
        LastEarnedCoins = CoinsRun + Mathf.FloorToInt(RunTime / 10f);
        BankCoins();
        int finalScore = Score + Kills * 10;
        if (finalScore > SaveSystem.BestScore) SaveSystem.BestScore = finalScore;
        if (RunTime > SaveSystem.BestTime) SaveSystem.BestTime = RunTime;
        if (Kills > SaveSystem.BestKills) SaveSystem.BestKills = Kills;
        SetState(State.GameOver);
    }

    int BankCoins()
    {
        int earned = CoinsRun + Mathf.FloorToInt(RunTime / 10f);
        SaveSystem.AddCoins(earned);
        return earned;
    }

    public int LastEarnedCoins { get; private set; }
    public void CaptureEarned() { LastEarnedCoins = CoinsRun + Mathf.FloorToInt(RunTime / 10f); }
    public int FinalScore => Score + Kills * 10;

    void SetState(State s)
    {
        CurrentState = s;
        Time.timeScale = (s == State.Playing) ? 1f : 0f;
        OnStateChanged?.Invoke(s);
    }

    void Update()
    {
        if (CurrentState == State.Playing)
        {
            RunTime += Time.deltaTime;
            Score += Mathf.FloorToInt(Time.deltaTime * 10f);
        }
    }
}
