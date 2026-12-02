using Toybox.Application as App;
using Toybox.Lang as L;
// Only local UI preferences. Failed writes do not claim persistence.
class HgPrefs {
    var touch=true;var signal=2;var eco=false;var saved=true;
    function initialize(){
        try{
            var r=App.Storage.getValue("hgPrefs1");
            if(r!=null){var p=r as L.Dictionary;touch=p["touch"]==true;eco=p["eco"]==true;signal=p["signal"];if(!(signal instanceof L.Number)||signal<0||signal>2){signal=2;}}
            else{var prior=App.Storage.getValue("touchTraining");touch=prior==null?true:prior==true;}
        }catch(e){saved=false;}
    }
    function change(row,delta){
        if(row==0){touch=!touch;}else if(row==1){signal=(signal+delta+3)%3;}else if(row==2){eco=!eco;}
        try{App.Storage.setValue("hgPrefs1",{"touch"=>touch,"signal"=>signal,"eco"=>eco});saved=true;}catch(e){saved=false;}
    }
    function value(row){if(row==0){return touch?"TOUCH + KNAPP":"BERRE KNAPP";}if(row==1){return ["STILLE","VIKTIGE","ALLE"][signal];}return eco?"SPARING":"STANDARD";}
}
