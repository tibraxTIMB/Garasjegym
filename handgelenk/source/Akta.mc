using Toybox.Application as App;
// A bounded, explicit local journal. No auto deletion, no guessed sync status.
// Separate records keep the older vivoactive heap from loading all detailed sets.
class Akta {
    var index=[];
    var healthy=true;
    function initialize() {
        try {var data=App.Storage.getValue("hg2Index");if(data!=null){index=data;}}catch(e){healthy=false;}
    }
    function count(){return index.size();}
    function canStart(){return healthy && index.size()<12;}
    function newId(epoch){
        if(!canStart()){return null;}
        try {
            var n=App.Storage.getValue("hg2Serial");if(n==null){n=0;}n+=1;
            App.Storage.setValue("hg2Serial",n);
            return epoch.toString()+"-"+n.toString();
        }catch(e){healthy=false;return null;}
    }
    function writeDraft(record){
        try{App.Storage.setValue("hg2Draft",record);return true;}catch(e){return false;}
    }
    function finalize(record,clear){
        try{
            var id=record["id"];if(id==null){return false;}
            var seen=false;
            for(var i=0;i<index.size();i+=1){if(index[i].equals(id)){seen=true;}}
            if(!seen && index.size()>=12){return false;}
            App.Storage.setValue("hg2Result-"+id,record);
            if(!seen){
                var next=[id];for(var j=0;j<index.size();j+=1){next.add(index[j]);}
                App.Storage.setValue("hg2Index",next);index=next;
            }
            if(clear){App.Storage.deleteValue("hg2Draft");}
            healthy=true;return true;
        }catch(e){return false;}
    }
    function recover(){
        try{
            var saved=App.Storage.getValue("hg2Index");index=saved==null?[]:saved;
            var record=App.Storage.getValue("hg2Draft");
            if(record!=null){
                // A final archive may already have been saved before draft deletion.
                var prior=App.Storage.getValue("hg2Result-"+record["id"]);
                if(prior!=null && (prior["fitStatus"].equals("FIT LAGRA")||prior["fitStatus"].equals("FIT LAGRA DELVIS"))){
                    if(!finalize(prior,true)){healthy=false;return false;}
                }
                else {
                    if(record["reason"].equals("in_progress")){record["reason"]="interrupted";}
                    record["fitStatus"]="FIT UKJENT";
                    if(!finalize(record,true)){healthy=false;return false;}
                }
            }
            healthy=true;return true;
        }catch(e){healthy=false;return false;}
    }
    function readAt(pos){
        if(pos<0||pos>=index.size()){return null;}
        try{return App.Storage.getValue("hg2Result-"+index[pos]);}catch(e){return null;}
    }
    function removeAt(pos){
        if(pos<0||pos>=index.size()){return false;}
        try {
            var draft=App.Storage.getValue("hg2Draft");
            if(draft!=null && draft["id"].equals(index[pos])){return false;}
            var id=index[pos];var next=[];
            for(var i=0;i<index.size();i+=1){if(i!=pos){next.add(index[i]);}}
            App.Storage.setValue("hg2Index",next);index=next;
            App.Storage.deleteValue("hg2Result-"+id);healthy=true;return true;
        }catch(e){return false;}
    }
}
