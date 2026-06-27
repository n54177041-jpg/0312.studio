// ============================================================
// 0312-STUDIO - PROFESYONEL DAW MOTORU
// ============================================================

// --- STATE ---
const state = {
    bpm: 120,
    steps: 16,
    channels: [],
    playing: false,
    recording: false,
    currentStep: 0,
    audioContext: null,
    stepTimer: null,
    isRecording: false,
    recordedNotes: [],
    startTime: 0,
    isPlaying: false,
    currentStepIndex: 0,
    lastStepTime: 0
};

// --- SES SENTEZİ ---
function initAudio() {
    if (!state.audioContext) {
        state.audioContext = new(window.AudioContext || window.webkitAudioContext)();
    }
    if (state.audioContext.state === 'suspended') {
        state.audioContext.resume();
    }
    return state.audioContext;
}

function playNote(frequency, duration = 0.3, volume = 0.3, type = 'sawtooth') {
    const ctx = initAudio();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(Math.min(1, volume), ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + duration);
    return osc;
}

function playDrum(type, volume = 0.5) {
    const ctx = initAudio();
    const bufferSize = ctx.sampleRate * 0.3;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
        const t = i / ctx.sampleRate;
        if (type === 'kick') {
            data[i] = Math.sin(t * 80) * Math.exp(-t * 12) * 0.8;
        } else if (type === 'snare') {
            data[i] = (Math.random() * 2 - 1) * Math.exp(-t * 25) * 0.6 +
                Math.sin(t * 200) * Math.exp(-t * 10) * 0.3;
        } else if (type === 'hat') {
            data[i] = (Math.random() * 2 - 1) * Math.exp(-t * 200) * 0.4;
        } else if (type === 'clap') {
            data[i] = (Math.random() * 2 - 1) * Math.exp(-t * 30) * 0.5;
        } else {
            data[i] = Math.sin(t * 440) * Math.exp(-t * 5) * 0.3;
        }
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = Math.min(1, volume);
    source.connect(gain);
    gain.connect(ctx.destination);
    source.start(ctx.currentTime);
    return source;
}

// --- KANAL OLUŞTUR ---
const SOUND_TYPES = ['kick', 'snare', 'hat', 'clap', 'synth', 'bass', 'pad', 'lead'];
const SOUND_NAMES = ['Kick', 'Snare', 'Hi-Hat', 'Clap', 'Synth', 'Bass', 'Pad', 'Lead'];
const SOUND_COLORS = ['#ff6a00', '#ffaa00', '#ffdd00', '#ff8800', '#00ccff', '#00ff88', '#ff44ff', '#44ff44'];

function createChannel(name, soundType = 'synth', color = '#ff6a00') {
    const steps = Array(state.steps).fill(false);
    return {
        id: Date.now() + Math.random() * 1000,
        name: name,
        soundType: soundType,
        color: color,
        steps: steps,
        volume: 0.7,
        muted: false,
        pitch: 60 + Math.floor(Math.random() * 24),
        fx: 'none'
    };
}

// --- BAŞLANGIÇ KANALLARI ---
function initChannels() {
    state.channels = [
        createChannel('Kick', 'kick', '#ff6a00'),
        createChannel('Snare', 'snare', '#ffaa00'),
        createChannel('Hi-Hat', 'hat', '#ffdd00'),
        createChannel('Clap', 'clap', '#ff8800'),
        createChannel('Synth', 'synth', '#00ccff'),
        createChannel('Bass', 'bass', '#00ff88'),
    ];

    state.channels[0].steps = [true, false, false, false, true, false, false, false, true, false, false, false, true, false,
        false, false
    ];
    state.channels[1].steps = [false, false, false, false, true, false, false, false, false, false, false, false, true,
        false, false, false
    ];
    state.channels[2].steps = [true, false, true, false, true, false, true, false, true, false, true, false, true, false,
        true, false
    ];
    state.channels[3].steps = [false, false, false, false, false, false, false, false, true, false, false, false, false,
        false, false, false
    ];
    state.channels[4].steps = [true, false, false, false, false, false, false, false, true, false, false, false, false,
        false, false, false
    ];
    state.channels[5].steps = [true, false, false, false, false, false, false, false, false, false, false, false, false,
        false, false, false
    ];
}

// --- RENDER FUNCTIONS ---

// Channel Rack
function renderChannels() {
    const container = document.getElementById('channelList');
    if (!container) return;
    container.innerHTML = '';

    state.channels.forEach((ch, index) => {
        const div = document.createElement('div');
        div.className = 'channel';
        div.style.borderLeftColor = ch.color;
        div.innerHTML = `
            <div class="ch-info">
                <span class="color-dot" style="background:${ch.color}"></span>
                <span class="ch-name">${ch.name}</span>
            </div>
            <div class="ch-controls">
                <input type="range" class="vol" min="0" max="1" step="0.01" value="${ch.volume}" data-index="${index}">
                <button class="mute ${ch.muted ? 'active' : ''}" data-index="${index}">${ch.muted ? '🔇' : '🔊'}</button>
            </div>
        `;
        container.appendChild(div);
    });

    // Volume events
    document.querySelectorAll('.channel .vol').forEach(el => {
        el.addEventListener('input', (e) => {
            const idx = parseInt(e.target.dataset.index);
            state.channels[idx].volume = parseFloat(e.target.value);
            renderMixer();
        });
    });

    // Mute events
    document.querySelectorAll('.channel .mute').forEach(el => {
        el.addEventListener('click', (e) => {
            const idx = parseInt(e.target.dataset.index);
            state.channels[idx].muted = !state.channels[idx].muted;
            renderChannels();
            renderSequencer();
            renderMixer();
        });
    });
}

// Step Sequencer
function renderSequencer() {
    const container = document.getElementById('seqGrid');
    if (!container) return;
    container.innerHTML = '';

    state.channels.forEach((ch, chIdx) => {
        const row = document.createElement('div');
        row.className = 'seq-row';
        const label = document.createElement('span');
        label.className = 'label';
        label.textContent = ch.name;
        row.appendChild(label);

        ch.steps.forEach((active, stepIdx) => {
            const step = document.createElement('div');
            step.className = 'seq-step' + (active ? ' active' : '') +
                (state.currentStep === stepIdx ? ' hit' : '');
            step.dataset.channel = chIdx;
            step.dataset.step = stepIdx;
            step.addEventListener('click', () => {
                ch.steps[stepIdx] = !ch.steps[stepIdx];
                renderSequencer();
            });
            row.appendChild(step);
        });
        container.appendChild(row);
    });
}

// Mixer
function renderMixer() {
    const container = document.getElementById('mixerList');
    if (!container) return;
    container.innerHTML = '';

    state.channels.forEach((ch, idx) => {
        const div = document.createElement('div');
        div.className = 'mixer-channel';
        div.innerHTML = `
            <span class="ch-label">${ch.name}</span>
            <input type="range" class="fader" min="0" max="1" step="0.01" value="${ch.volume}" data-index="${idx}">
            <div class="fx">FX: ${ch.fx || 'none'}</div>
            <div class="type">${ch.soundType}</div>
        `;
        container.appendChild(div);
    });

    document.querySelectorAll('.mixer-channel .fader').forEach(el => {
        el.addEventListener('input', (e) => {
            const idx = parseInt(e.target.dataset.index);
            state.channels[idx].volume = parseFloat(e.target.value);
            renderChannels();
        });
    });
}

// Piano Roll
function renderPiano() {
    const container = document.getElementById('pianoRoll');
    if (!container) return;
    container.innerHTML = '';

    const notes = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
    for (let oct = 2; oct < 6; oct++) {
        for (let n = 0; n < 12; n++) {
            const key = document.createElement('div');
            const isBlack = n === 1 || n === 3 || n === 6 || n === 8 || n === 10;
            key.className = 'key' + (isBlack ? ' black' : ' white');
            const freq = 440 * Math.pow(2, ((oct - 4) * 12 + n - 9) / 12);
            key.textContent = notes[n] + oct;
            key.dataset.freq = freq;

            key.addEventListener('mousedown', () => {
                key.classList.add('pressed');
                playNote(freq, 0.5, 0.3, 'sawtooth');
                if (state.isRecording) {
                    state.recordedNotes.push({
                        freq: freq,
                        time: Date.now() - state.startTime,
                        duration: 0.5
                    });
                }
            });
            key.addEventListener('mouseup', () => key.classList.remove('pressed'));
            key.addEventListener('mouseleave', () => key.classList.remove('pressed'));
            container.appendChild(key);
        }
    }
}

// --- PLAYBACK ---
function startPlayback() {
    if (state.isPlaying) return;
    if (state.channels.length === 0) return;
    initAudio();
    state.isPlaying = true;
    document.getElementById('playBtn').textContent = '⏸️ PAUSE';
    state.currentStepIndex = 0;
    state.lastStepTime = Date.now();

    const stepDuration = 60 / state.bpm / 4;

    function tick() {
        if (!state.isPlaying) return;
        const now = Date.now();
        const elapsed = (now - state.lastStepTime) / 1000;
        if (elapsed >= stepDuration) {
            state.lastStepTime = now;
            playStep(state.currentStepIndex);
            state.currentStepIndex = (state.currentStepIndex + 1) % state.steps;
            state.currentStep = state.currentStepIndex;
            renderSequencer();

            const totalSec = (state.currentStepIndex / state.steps) * (60 / state.bpm) * 4;
            const min = Math.floor(totalSec / 60);
            const sec = Math.floor(totalSec % 60);
            const tenth = Math.floor((totalSec % 1) * 10);
            document.getElementById('timeDisplay').textContent =
                `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${tenth}`;
        }
        state.stepTimer = requestAnimationFrame(tick);
    }
    tick();
}

function stopPlayback() {
    state.isPlaying = false;
    if (state.stepTimer) {
        cancelAnimationFrame(state.stepTimer);
        state.stepTimer = null;
    }
    document.getElementById('playBtn').textContent = '▶️ PLAY';
    state.currentStepIndex = 0;
    state.currentStep = -1;
    renderSequencer();
}

function playStep(stepIndex) {
    state.channels.forEach((ch) => {
        if (ch.muted) return;
        if (ch.steps[stepIndex]) {
            const vol = ch.volume * 0.5;
            if (['kick', 'snare', 'hat', 'clap'].includes(ch.soundType)) {
                playDrum(ch.soundType, vol);
            } else {
                const freq = 440 * Math.pow(2, (ch.pitch - 69) / 12);
                const waveType = ch.soundType === 'bass' ? 'square' : 'sawtooth';
                playNote(freq, 0.3, vol, waveType);
            }
        }
    });
}

// --- KAYIT ---
function toggleRecord() {
    state.isRecording = !state.isRecording;
    const btn = document.getElementById('recordBtn');
    if (state.isRecording) {
        state.recordedNotes = [];
        state.startTime = Date.now();
        btn.textContent = '🔴 KAYIT (DUR)';
        btn.style.background = '#ff0000';
        if (!state.isPlaying) startPlayback();
    } else {
        btn.textContent = '🔴 KAYIT';
        btn.style.background = '';
        if (state.recordedNotes.length > 0) {
            const idx = state.channels.length + 1;
            const newCh = createChannel('Rec_' + idx, 'synth', '#ff44ff');
            state.recordedNotes.forEach(n => {
                const step = Math.floor((n.time / 1000) / (60 / state.bpm / 4) * 4) % state.steps;
                if (step >= 0 && step < state.steps) {
                    newCh.steps[step] = true;
                }
            });
            state.channels.push(newCh);
            renderAll();
        }
    }
}

// --- TEMİZLE ---
function clearAll() {
    if (!confirm('Tüm pattern\'leri temizlemek istediğinize emin misiniz?')) return;
    state.channels.forEach(ch => {
        ch.steps = Array(state.steps).fill(false);
    });
    renderAll();
}

// --- KAYDET / YÜKLE ---
function saveProject() {
    const data = {
        bpm: state.bpm,
        steps: state.steps,
        channels: state.channels.map(ch => ({
            name: ch.name,
            soundType: ch.soundType,
            color: ch.color,
            steps: ch.steps,
            volume: ch.volume,
            muted: ch.muted,
            pitch: ch.pitch,
            fx: ch.fx
        }))
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = '0312-studio-project.json';
    a.click();
    URL.revokeObjectURL(url);
}

function loadProject() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
            try {
                const data = JSON.parse(ev.target.result);
                state.bpm = data.bpm || 120;
                state.steps = data.steps || 16;
                document.getElementById('bpmInput').value = state.bpm;
                state.channels = data.channels.map(ch => ({
                    ...ch,
                    id: Date.now() + Math.random() * 1000
                }));
                renderAll();
            } catch (err) {
                alert('Dosya okunamadı! Geçerli bir JSON dosyası seçin.');
            }
        };
        reader.readAsText(file);
    };
    input.click();
}

// --- DIŞA AKTAR (WAV) ---
function exportWav() {
    const ctx = initAudio();
    const duration = 4;
    const sampleRate = 44100;
    const buffer = ctx.createBuffer(2, sampleRate * duration, sampleRate);
    const left = buffer.getChannelData(0);
    const right = buffer.getChannelData(1);

    for (let i = 0; i < left.length; i++) {
        const t = i / sampleRate;
        const stepIdx = Math.floor(t / (60 / state.bpm / 4)) % state.steps;
        let val = 0;
        state.channels.forEach(ch => {
            if (!ch.muted && ch.steps[stepIdx]) {
                const freq = ch.soundType === 'kick' ? 60 : 440 * Math.pow(2, (ch.pitch - 69) / 12);
                const amp = 0.08 * ch.volume;
                if (['kick', 'snare', 'hat', 'clap'].includes(ch.soundType)) {
                    val += Math.sin(t * freq * 2 * Math.PI) * Math.exp(-t * 5) * amp * 2;
                } else {
                    val += Math.sin(t * freq * 2 * Math.PI) * amp;
                }
            }
        });
        left[i] = Math.max(-0.8, Math.min(0.8, val));
        right[i] = left[i];
    }

    const wavBuffer = createWav(buffer);
    const blob = new Blob([wavBuffer], { type: 'audio/wav' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = '0312-studio-export.wav';
    a.click();
    URL.revokeObjectURL(url);
}

function createWav(buffer) {
    const numChannels = buffer.numberOfChannels;
    const sampleRate = buffer.sampleRate;
    const length = buffer.length;
    const data = new Float32Array(length * numChannels);
    for (let ch = 0; ch < numChannels; ch++) {
        const channelData = buffer.getChannelData(ch);
        for (let i = 0; i < length; i++) {
            data[i * numChannels + ch] = channelData[i];
        }
    }
    const wav = new ArrayBuffer(44 + data.length * 2);
    const view = new DataView(wav);
    writeString(view, 0, 'RIFF');
    view.setUint32(4, 36 + data.length * 2, true);
    writeString(view, 8, 'WAVE');
    writeString(view, 12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, numChannels, true);
    view.set