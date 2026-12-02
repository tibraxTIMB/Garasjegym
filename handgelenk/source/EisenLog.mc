// Actual explicitly confirmed sets. Stable v1 local exercise list, not the GG catalogue.
// Weight is quarter-kilograms internally; -1 means unknown, zero means no external load.
class EisenLog {
    var exercises=["BENKPRESS","KNEBOY","MARKLOFT","FRONTBOY","SKULDERPRESS","ROING STANG","PULL-UP","PUSH-UP","DIPS","CLEAN","SNATCH","ANNAN OVING"];
    var rows=[];
    var exercise=0;
    var reps=5;
    var load=-1;
    var weightStep=10;
    function initialize(){}
    function reset(){rows=[];exercise=0;reps=5;load=-1;}
    var priorExercise=0;var priorReps=5;var priorLoad=-1;
    function beginEdit(){priorExercise=exercise;priorReps=reps;priorLoad=load;}
    function cancelEdit(){exercise=priorExercise;reps=priorReps;load=priorLoad;}
    function adjust(field,delta){
        if(field==0){
            exercise=(exercise+delta+exercises.size()*5)%exercises.size();reps=5;load=-1;
            // Previous values are only proposals until START explicitly confirms.
            for(var i=rows.size()-1;i>=0;i-=1){if(rows[i][0]==exercise){reps=rows[i][1];load=rows[i][2];break;}}
        }else if(field==1){reps=maxValue(1,minValue(200,reps+delta));}
        else if(field==2){
            if(load<0 && delta>0){load=0;}
            else if(load==0 && delta<0){load=-1;}
            else {load=maxValue(0,minValue(1600,load+delta*weightStep));}
        }
    }
    function kgText(q){if(q<0){return "UKJEND";}return (q/4.0).format(q%4==0?"%.0f":q%2==0?"%.1f":"%.2f")+" kg";}
    // Repeat only an explicitly recorded, unchanged set with a known load.
    function repeatEligible(){
        if(rows.size()==0||rows.size()>=60||load<0){return false;}
        var last=rows[rows.size()-1];
        return last[0]==exercise&&last[1]==reps&&last[2]==load;
    }
    function restoreLast(){
        if(rows.size()==0){exercise=0;reps=5;load=-1;return;}
        var last=rows[rows.size()-1];exercise=last[0];reps=last[1];load=last[2];
    }
    function confirm(seconds){rows.add([exercise,reps,load,seconds]);}
    function totalReps(){var n=0;for(var i=0;i<rows.size();i+=1){n+=rows[i][1];}return n;}
    function knownVolume(){var n=0.0;for(var i=0;i<rows.size();i+=1){if(rows[i][2]>=0){n+=rows[i][1]*rows[i][2]/4.0;}}return n;}
    function summary(){
        var result="";
        for(var i=0;i<rows.size();i+=1){
            var r=rows[i];var item=exercises[r[0]]+" "+r[1].toString()+"x"+kgText(r[2])+"; ";
            if(result.length()+item.length()>212){return result+"...";}
            result+=item;
        }
        return result;
    }
}
