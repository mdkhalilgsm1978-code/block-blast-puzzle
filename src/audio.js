// WebAudio music+SFX; silenced during ads/background (Turbo v3.1.4 lesson)
// Separate Sound (SFX) and Music toggles (v1.3.0). Existing bb-muted key kept
// as the Sound setting so saved preferences survive the update.
class A{constructor(){this.ctx=null;this.timer=null;this.step=0;this.reasons=new Set();this.wanted=false;
 this.muted=localStorage.getItem('bb-muted')==='1';
 this.musicMuted=localStorage.getItem('bb-music-muted')==='1';}
init(){if(this.ctx){if(this.ctx.state==='suspended'&&!this.reasons.size)this.ctx.resume();return;}const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;this.ctx=new AC();this.g=this.ctx.createGain();this.g.gain.value=.5;this.g.connect(this.ctx.destination);if(this.wanted)this._start();}
silence(r){this.reasons.add(r);if(this.ctx&&this.ctx.state==='running')try{this.ctx.suspend()}catch(e){}}
unsilence(r){this.reasons.delete(r);if(this.reasons.size)return;if(this.ctx&&this.ctx.state==='suspended')try{this.ctx.resume()}catch(e){}if(this.wanted&&!this.timer&&this.ctx)this._start();}
silenceForAd(){this.silence('ad')}resumeAfterAd(){this.unsilence('ad')}
tone(f,d=.15,type='sine',v=.15,when=0,music=false){if(!this.ctx||this.reasons.size)return;if(music?this.musicMuted:this.muted)return;const t=this.ctx.currentTime+when,o=this.ctx.createOscillator(),g=this.ctx.createGain();o.type=type;o.frequency.value=f;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g);g.connect(this.g);o.start(t);o.stop(t+d);}
startMusic(){this.wanted=true;if(this.ctx&&!this.reasons.size)this._start();}
_start(){if(this.timer||!this.ctx)return;const notes=[262,330,392,523,392,330,294,392];this.timer=setInterval(()=>{if(this.reasons.size||this.musicMuted)return;this.tone(notes[this.step++%notes.length],.35,'triangle',.05,0,true);},420);}
place(){this.tone(520,.08,'triangle',.12)}clear(n=1){[660,880,1100].slice(0,1+n).forEach((f,i)=>this.tone(f,.18,'sine',.14,i*.07))}over(){[392,330,262].forEach((f,i)=>this.tone(f,.3,'triangle',.12,i*.18))}coin(){this.tone(1320,.12,'sine',.12);this.tone(1760,.2,'sine',.1,.08)}
toggleMute(){this.muted=!this.muted;localStorage.setItem('bb-muted',this.muted?'1':'0');return this.muted;}
toggleMusic(){this.musicMuted=!this.musicMuted;localStorage.setItem('bb-music-muted',this.musicMuted?'1':'0');if(!this.musicMuted)this.startMusic();return this.musicMuted;}}
export const audio=new A();
