using Toybox.Application as App;
using Toybox.Lang as L;
// Only local UI preferences. Failed writes do not claim persistence.
class HgPrefs {
    var touch=true;var touchRequired=false;var autoTouchLock=false;var signal=2;var eco=false;var saved=true;
    var prepIndex=0;var weightIndex=3;var favorite=0;
    var pageOrder=[16,11,3,26,27];
    function initialize(){
        try{
            var r=App.Storage.getValue("hgPrefs1");
            if(r instanceof L.Dictionary){
                // A partial or older preference record must retain safe defaults.
                if(r["touch"]==true||r["touch"]==false){touch=r["touch"]==true;}
                if(r["eco"]==true||r["eco"]==false){eco=r["eco"]==true;}
                autoTouchLock=r["autoTouchLock"]==true;
                prepIndex=validIndex(r["prep"],0,2);
                weightIndex=validIndex(r["weight"],3,4);
                favorite=validIndex(r["favorite"],0,6);
                signal=validIndex(r["signal"],2,2);
                restorePages(r["pages"]);
            }else if(r==null){
                var prior=App.Storage.getValue("touchTraining");
                if(prior==true||prior==false){touch=prior==true;}
            }else{saved=false;}
        }catch(e){saved=false;}
    }
    function restorePages(raw){
        if(!(raw instanceof L.Array)||raw.size()!=5){return;}
        var seen=[];var next=[];
        for(var i=0;i<5;i+=1){
            var v=raw[i];if(!(v instanceof L.Number)){return;}var id=v<0?-v:v;
            if(id!=16&&id!=11&&id!=3&&id!=26&&id!=27){return;}
            for(var j=0;j<seen.size();j+=1){if(seen[j]==id){return;}}
            seen.add(id);next.add(v);
        }
        pageOrder=next;
    }
    function togglePage(i){if(i>=0&&i<5){pageOrder[i]=-pageOrder[i];persist();}}
    function movePage(i,delta){
        var j=i+delta;if(i<0||i>=5||j<0||j>=5){return i;}
        var old=pageOrder[i];pageOrder[i]=pageOrder[j];pageOrder[j]=old;persist();return j;
    }
    function resetPages(){pageOrder=[16,11,3,26,27];persist();}
    function validIndex(v,fallback,high){return v instanceof L.Number&&v>=0&&v<=high?v:fallback;}
    function prepSeconds(){return [3,5,10][prepIndex];}
    function weightStep(){return [1,2,4,10,20][weightIndex];}
    function setFavorite(mode){favorite=validIndex(mode,0,6);persist();}
    function persist(){
        try{App.Storage.setValue("hgPrefs1",{"touch"=>touch,"autoTouchLock"=>autoTouchLock,"signal"=>signal,"eco"=>eco,"prep"=>prepIndex,"weight"=>weightIndex,"favorite"=>favorite,"pages"=>pageOrder});saved=true;}catch(e){saved=false;}
    }
    function change(row,delta){
        if(row==0){if(hgSimpleProfile()){touch=true;autoTouchLock=!autoTouchLock;}else if(touchRequired){touch=true;return;}else{touch=!touch;}}else if(row==1){signal=(signal+delta+3)%3;}else if(row==2){eco=!eco;}else if(row==4){prepIndex=(prepIndex+delta+3)%3;}else if(row==5){weightIndex=(weightIndex+delta+5)%5;}
        persist();
    }
    function value(row){if(row==0){if(hgSimpleProfile()){return autoTouchLock?"Automatisk lås":"Touch aktiv";}return touchRequired?(hgAmoled()?"Touch + 3 knappar":"Touch + 2 knappar"):touch?"TOUCH + KNAPP":"BERRE KNAPP";}if(row==1){return ["STILLE","VIKTIGE","ALLE"][signal];}if(row==2){return eco?"Sparing":"Standard";}if(row==4){return prepSeconds().toString()+" s";}if(row==5){return ["0,25 kg","0,5 kg","1 kg","2,5 kg","5 kg"][weightIndex];}return "";}
}
