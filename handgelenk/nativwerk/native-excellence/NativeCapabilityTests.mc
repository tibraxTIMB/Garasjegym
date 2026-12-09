// Test-only file copied into a temporary checkout of the watch project.
using Toybox.Test as Test;
using Toybox.Lang as Lang;
using Toybox.PersistedContent as Pc;
using Toybox.Communications as Comm;
using Toybox.System as Sys;
using Toybox.WatchUi as Ui;
(:test)
function nativeHandoffSymbols(logger as Test.Logger) as Lang.Boolean {
    Test.assert(Pc has :Workout);
    Test.assert(Comm has :HTTP_RESPONSE_CONTENT_TYPE_FIT);
    Test.assert(Sys has :exitTo);
    Test.assert(Ui has :BehaviorDelegate);
    Test.assert(Ui has :Menu2);
    return true;
}

 // P03 starter: actual product Uhrwerk class, deterministic timestamps, no mock timer.
(:test)
function pruefwerkTimerLifecycle(logger as Test.Logger) as Lang.Boolean {
    for(var m=0;m<7;m+=1){
        var u=new Uhrwerk();
        u.mode=m;u.minutes=1;u.every=75;u.emomSets=3;u.work=20;u.rest=10;u.slots=2;
        u.start(10000);
        Test.assert(u.prep&&u.state==0);
        Test.assert(u.tick(12999)==0);
        Test.assert(u.tick(13000)==1);
        Test.assert(u.elapsed(16000)==3000);
        Test.assert(u.registerLap(16000));
        Test.assert(!u.registerLap(16001));
        u.toggle(16000);
        Test.assert(u.state==2&&u.elapsed(31000)==3000);
        Test.assert(u.undoLap()&&u.lapCount()==0);
        u.toggle(31000);
        Test.assert(u.state==1&&u.elapsed(32000)==4000);
        u.finish(32000);
        Test.assert(u.state==3&&u.elapsed(45000)==4000);
        Test.assert(!u.registerLap(45000));
        u.reset();Test.assert(u.state==0&&u.lapCount()==0);
    }
    return true;
}
(:test)
function pruefwerkEmom(logger as Test.Logger) as Lang.Boolean {
    var u=new Uhrwerk();u.mode=1;u.every=75;u.emomSets=3;
    u.start(10000);Test.assert(u.tick(13000)==1);
    Test.assert(u.limit()==225000);
    Test.assert(u.tick(87999)==0);
    Test.assert(u.tick(88000)==2);
    Test.assert(u.tick(88000)==0);
    Test.assert(u.tick(163000)==2);
    Test.assert(u.tick(238001)==4);
    Test.assert(u.elapsed(240000)==225000&&u.displaySeconds(240000)==0);
    return true;
}
(:test)
function pruefwerkInterval(logger as Test.Logger) as Lang.Boolean {
    for(var m=2;m<=3;m+=1){
        var u=new Uhrwerk();u.mode=m;u.work=20;u.rest=10;u.slots=2;u.finalRest=false;
        Test.assert(u.limit()==50000);u.start(10000);Test.assert(u.tick(13000)==1);
        Test.assert(u.tick(33000)==3);Test.assert(u.tick(33001)==0);
        Test.assert(u.tick(43000)==2);Test.assert(u.tick(63000)==4);
        Test.assert(u.elapsed(64000)==50000);
        u.reset();Test.assert(u.finalRest);Test.assert(u.limit()==60000);
    }
    return true;
}
(:test)
function pruefwerkCapAndCancel(logger as Test.Logger) as Lang.Boolean {
    var u=new Uhrwerk();u.mode=4;u.exactCap=60;
    u.start(10000);u.toggle(11000);Test.assert(!u.prep&&u.tick(15000)==0);
    u.start(20000);Test.assert(u.tick(23000)==1);Test.assert(u.tick(83001)==4);
    Test.assert(u.elapsed(84000)==60000&&u.displaySeconds(84000)==0);
    Test.assert(naturalFinishStatus(4).equals("time_cap"));
    Test.assert(naturalFinishStatus(0).equals("completed"));
    return true;
}
(:test)
function pruefwerkHomeHitGeometry(logger as Test.Logger) as Lang.Boolean {
    Test.assert(hgHomeChoices()==3);
    for(var i=0;i<hgHomeChoices();i+=1){
        var r=hgHomeRect(i);
        var dx=130-r[0];var dy=maxValue(130-r[1],r[1]+r[3]-130);
        // Include both outer corners plus round-mask margin on 260-unit canvas.
        Test.assert(dx*dx+dy*dy<126*126);
        Test.assert(hgHomeHit(r[0]+r[2]/2,r[1]+r[3]/2)==i);
        Test.assert(hgHomeHit(r[0],r[1])==i);
        Test.assert(hgHomeHit(r[0]+r[2],r[1])!=i);
    }
    Test.assert(hgHomeHit(130,139)==-1);
    Test.assert(hgHomeHit(130,185)==-1);
    Test.assert(hgHomeHit(130,210)==2);
    Test.assert(hgHomeHit(130,49)==-1);
    var p=hgPreviewRect();
    Test.assert(hgPreviewHit(p[0]+p[2]/2,p[1]+p[3]/2));
    Test.assert(!hgPreviewHit(p[0]+p[2],p[1]));
    return true;
}

(:test)
function pruefwerkHomeTransportStatus(logger as Test.Logger) as Lang.Boolean {
    Test.assert(hgHomeTransportStatus(false,false).equals("GG utan nett"));
    Test.assert(hgHomeTransportStatus(false,true).equals("GG utan nett"));
    Test.assert(hgHomeTransportStatus(true,false).equals("GG ikkje verifisert"));
    Test.assert(hgHomeTransportStatus(true,true).equals("GG verifisert"));
    return true;
}

(:test)
function pruefwerkActaPartialAndMissing(logger as Test.Logger) as Lang.Boolean {
    var part={"id"=>"part-a","mode"=>0};
    var plan={"parts"=>[part,{"id"=>"part-b","mode"=>6}]};
    var results=[{"id"=>"part-a","status"=>"incomplete","elapsed"=>42,"sets"=>[],"rounds"=>1,"extra"=>2}];
    Test.assert(hgActaReviewPageCount(true,plan)==4);
    Test.assert(hgActaReviewPageCount(false,plan)==2);
    var review=hgActaReviewPartData(part,results,0);
    Test.assert(review["status"].equals("Ufullført")&&review["rounds"]==1&&review["extra"]==2);
    var missing=hgActaReviewPartData(plan["parts"][1],results,1);
    Test.assert(missing["status"].equals("Ikkje registrert")&&missing["elapsed"]==null&&missing["sets"]==0);
    return true;
}
