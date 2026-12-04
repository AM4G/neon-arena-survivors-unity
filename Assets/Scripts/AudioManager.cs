using System.Collections.Generic;
using UnityEngine;

/// <summary>
/// Procedural SFX (no audio assets required, so the project builds with zero binary files).
/// Generates AudioClips at runtime using additive synthesis.
/// </summary>
public class AudioManager : MonoBehaviour
{
    public static AudioManager Instance { get; private set; }

    AudioSource src;
    readonly Dictionary<string, AudioClip> clips = new Dictionary<string, AudioClip>();
    bool muted;

    void Awake()
    {
        Instance = this;
        src = gameObject.AddComponent<AudioSource>();
        src.playOnAwake = false;
        src.spatialBlend = 0f;
        muted = !SaveSystem.SoundOn;

        clips["shoot"] = MakeClip(880, 0.07f, Wave.Square, 0.10f);
        clips["hit"] = MakeClip(220, 0.05f, Wave.Saw, 0.13f);
        clips["pickup"] = MakeClip(1320, 0.06f, Wave.Sine, 0.16f);
        clips["level"] = MakeClip(523, 0.22f, Wave.Sine, 0.22f, 900);
        clips["hurt"] = MakeClip(110, 0.18f, Wave.Saw, 0.25f);
        clips["dash"] = MakeClip(440, 0.10f, Wave.Sine, 0.16f, 700);
        clips["boss"] = MakeClip(98, 0.45f, Wave.Saw, 0.28f);
        clips["die"] = MakeClip(160, 0.12f, Wave.Square, 0.14f);
        clips["zap"] = MakeClip(1200, 0.08f, Wave.Saw, 0.16f);
        clips["coin"] = MakeClip(1568, 0.09f, Wave.Sine, 0.18f);
        clips["nova"] = MakeClip(180, 0.22f, Wave.Sine, 0.22f, 400);
        clips["click"] = MakeClip(660, 0.05f, Wave.Square, 0.12f);
    }

    enum Wave { Sine, Square, Saw }

    AudioClip MakeClip(float freq, float seconds, Wave wave, float vol, float freqEnd = -1f)
    {
        int rate = 44100;
        int samples = Mathf.CeilToInt(rate * seconds);
        var data = new float[samples];
        for (int i = 0; i < samples; i++)
        {
            float t = (float)i / rate;
            float p = (float)i / samples;
            float f = freqEnd > 0f ? Mathf.Lerp(freq, freqEnd, p) : freq;
            float phase = 2f * Mathf.PI * f * t;
            float s;
            if (wave == Wave.Sine) s = Mathf.Sin(phase);
            else if (wave == Wave.Square) s = Mathf.Sign(Mathf.Sin(phase));
            else s = 2f * (phase / (2f * Mathf.PI) - Mathf.Floor(phase / (2f * Mathf.PI) + 0.5f));
            float env = Mathf.Exp(-6f * p);
            data[i] = s * env * vol;
        }
        var clip = AudioClip.Create("sfx_" + freq, samples, 1, rate, false);
        clip.SetData(data, 0);
        return clip;
    }

    void Play(string key, float pitchVar = 0.06f)
    {
        if (muted || !clips.ContainsKey(key)) return;
        src.pitch = Random.Range(1f - pitchVar, 1f + pitchVar);
        src.PlayOneShot(clips[key]);
    }

    public void SetMuted(bool m) => muted = m;
    public void PlayShoot() => Play("shoot");
    public void PlayHit() => Play("hit", 0.12f);
    public void PlayPickup() => Play("pickup");
    public void PlayLevelUp() => Play("level", 0f);
    public void PlayHurt() => Play("hurt", 0.1f);
    public void PlayDash() => Play("dash");
    public void PlayBoss() => Play("boss", 0f);
    public void PlayDie() => Play("die", 0.15f);
    public void PlayZap() => Play("zap");
    public void PlayCoin() => Play("coin");
    public void PlayNova() => Play("nova", 0f);
    public void PlayClick() => Play("click", 0.03f);
}
