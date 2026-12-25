package no.garasjegym.start;

final class RestWatch {
    long saved, since;
    RestWatch(long saved,long since){this.saved=saved;this.since=since;}
    boolean running(){return since>=0;}
    long elapsed(long now){return saved+(running()?Math.max(0,now-since):0);}
    void change(String action,long now){
        if("reset".equals(action)){saved=0;since=-1;}
        if("toggle".equals(action)){
            if(running()){saved=elapsed(now);since=-1;}
            else since=now;
        }
    }
}
