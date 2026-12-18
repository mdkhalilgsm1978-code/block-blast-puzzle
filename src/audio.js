// WebAudio SFX + 5-track music rotation + combo voice (v1.4.0)
// Silenced during ads/background (Turbo v3.1.4 lesson). Sound/Music toggles
// keep bb-muted / bb-music-muted keys so saved preferences survive updates.
const TRACKS=['01-sunny-blocks','02-candy-puzzle','03-royal-crown-groove','04-neon-blast','05-cozy-waltz'];
const VOICES=['wow','great','awesome','amazing','marvelous'];
class A{constructor(){this.ctx=null;this.reasons=new Set();this.wanted=false;this.music=null;this.voices={};
 this.muted=localStorage.getItem('bb-muted')==='1';
 this.musicMuted=localStorage.getItem('bb-music-muted')==='1';
 this.track=(parseInt(localStorage.getItem('bb-music-track')||'0',10)||0)%TRACKS.length;}
init(){if(this.ctx){if(this.ctx.state==='suspended'&&!this.reasons.size)this.ctx.resume();}
 else{const AC=window.AudioContext||window.webkitAudioContext;if(AC){this.ctx=new AC();this.g=this.ctx.createGain();this.g.gain.value=.5;this.g.connect(this.ctx.destination);}}
 if(this.wanted)this._playMusic();
 for(const v of VOICES)if(!this.voices[v]){const a=new Audio('/assets/voice/'+v+'.mp3');a.preload='auto';this.voices[v]=a;}}
silence(r){this.reasons.add(r);if(this.music)this.music.pause();if(this.ctx&&this.ctx.state==='running')try{this.ctx.suspend()}catch(e){}}
unsilence(r){this.reasons.delete(r);if(this.reasons.size)return;if(this.ctx&&this.ctx.state==='suspended')try{this.ctx.resume()}catch(e){}if(this.wanted)this._playMusic();}
silenceForAd(){this.silence('ad')}resumeAfterAd(){this.unsilence('ad')}
tone(f,d=.15,type='sine',v=.15,when=0){if(!this.ctx||this.reasons.size||this.muted)return;const t=this.ctx.currentTime+when,o=this.ctx.createOscillator(),g=this.ctx.createGain();o.type=type;o.frequency.value=f;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g);g.connect(this.g);o.start(t);o.stop(t+d);}
startMusic(){this.wanted=true;this._playMusic();}
_playMusic(){if(!this.wanted||this.musicMuted||this.reasons.size)return;
 if(!this.music){this.music=new Audio();this.music.volume=.5;this.music.preload='auto';
  this.music.addEventListener('ended',()=>{this.track=(this.track+1)%TRACKS.length;localStorage.setItem('bb-music-track',String(this.track));this.music.src='/assets/music/'+TRACKS[this.track]+'.mp3';this._playMusic();});
  this.music.src='/assets/music/'+TRACKS[this.track]+'.mp3';}
 const p=this.music.play();if(p&&p.catch)p.catch(()=>{});}
voice(word){if(this.muted||this.reasons.size)return;const a=this.voices[word];if(!a)return;
 try{a.currentTime=0;const p=a.play();if(p&&p.catch)p.catch(()=>{});}catch(e){}}
place(){this.tone(520,.08,'triangle',.12)}clear(n=1){[660,880,1100].slice(0,1+n).forEach((f,i)=>this.tone(f,.18,'sine',.14,i*.07))}over(){[392,330,262].forEach((f,i)=>this.tone(f,.3,'triangle',.12,i*.18))}coin(){this.tone(1320,.12,'sine',.12);this.tone(1760,.2,'sine',.1,.08)}
toggleMute(){this.muted=!this.muted;localStorage.setItem('bb-muted',this.muted?'1':'0');return this.muted;}
toggleMusic(){this.musicMuted=!this.musicMuted;localStorage.setItem('bb-music-muted',this.musicMuted?'1':'0');
 if(this.musicMuted){if(this.music)this.music.pause();}else this.startMusic();return this.musicMuted;}}
export const audio=new A();
