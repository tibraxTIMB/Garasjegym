package no.garasjegym.start;
final class Session {
 int sets,reps,seconds=90;
 long end,start=-1,elapsed;
 void rest(long now){end=now+seconds*1000L;}
 void adjust(int n){seconds=Math.max(15,Math.min(600,seconds+n));}
 void toggle(long now){if(start<0)start=now;else{elapsed+=now-start;start=-1;}}
 long watch(long now){return elapsed+(start<0?0:now-start);}
 int left(long now){return (int)Math.max(0,(end-now+999)/1000);}
 boolean finished(long now){if(end>0&&now>=end){end=0;return true;}return false;}
 void reset(){sets=reps=0;end=elapsed=0;start=-1;}
}

