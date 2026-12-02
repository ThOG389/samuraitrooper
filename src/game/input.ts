export type Action = "left" | "right" | "up" | "down" | "attack" | "jump" | "special" | "start" | "pause";
const KEYMAP: Record<string, Action> = {
  ArrowLeft:"left", KeyA:"left", ArrowRight:"right", KeyD:"right", ArrowUp:"up", KeyW:"up",
  ArrowDown:"down", KeyS:"down", KeyJ:"attack", KeyZ:"attack", Space:"attack", KeyK:"jump",
  KeyX:"jump", ShiftLeft:"jump", ShiftRight:"jump", KeyL:"special", KeyC:"special",
  Enter:"start", NumpadEnter:"start", Escape:"pause", KeyP:"pause"
};
export class Input {
  private down = new Set<Action>(); private virt = new Set<Action>();
  private pressedSet = new Set<Action>(); private attached = false;
  attach(): () => void {
    if (this.attached) return () => {}; this.attached = true;
    const kd=(e:KeyboardEvent)=>{const a=KEYMAP[e.code];if(!a)return;e.preventDefault();if(!e.repeat&&!this.down.has(a))this.pressedSet.add(a);this.down.add(a);};
    const ku=(e:KeyboardEvent)=>{const a=KEYMAP[e.code];if(a)this.down.delete(a);};
    const blur=()=>{this.down.clear();this.virt.clear();};
    window.addEventListener("keydown",kd);window.addEventListener("keyup",ku);window.addEventListener("blur",blur);
    return ()=>{window.removeEventListener("keydown",kd);window.removeEventListener("keyup",ku);window.removeEventListener("blur",blur);this.attached=false;};
  }
  isDown(a:Action):boolean{return this.down.has(a)||this.virt.has(a);}
  pressed(a:Action):boolean{return this.pressedSet.has(a);}
  setVirtual(a:Action,on:boolean):void{if(on){if(!this.virt.has(a))this.pressedSet.add(a);this.virt.add(a);}else this.virt.delete(a);}
  endFrame():void{this.pressedSet.clear();}
}