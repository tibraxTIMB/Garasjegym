// Read-only presentation helpers for ACTA. No sets are created from a plan.
function hgActaReviewPageCount(active,plan){
    return active&&plan!=null&&plan["parts"]!=null?2+plan["parts"].size():2;
}
function hgActaReviewPartData(part,results,index){
    var r=index>=0&&index<results.size()?results[index]:null;
    if(r==null||r["id"]==null||!r["id"].equals(part["id"])){
        return {"status"=>"Ikkje registrert","elapsed"=>null,"sets"=>0,"rounds"=>null,"extra"=>null};
    }
    var status=r["status"];var label="Registrert";
    if(status!=null){
        if(status.equals("completed")){label="Fullført";}
        else if(status.equals("incomplete")||status.equals("interrupted")){label="Ufullført";}
        else if(status.equals("time_cap")){label="Tidsgrense nådd";}
        else if(status.equals("stopped")){label="Stoppa";}
        else if(status.equals("skipped")){label="Hoppa over";}
    }
    var showScore=part["mode"]==0&&status!=null&&!status.equals("skipped");
    return {"status"=>label,"elapsed"=>r["elapsed"],"sets"=>r["sets"]==null?0:r["sets"].size(),
        "rounds"=>showScore?r["rounds"]:null,"extra"=>showScore?r["extra"]:null};
}
