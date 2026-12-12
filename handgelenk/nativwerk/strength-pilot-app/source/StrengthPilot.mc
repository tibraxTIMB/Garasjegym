using Toybox.Application as App;
using Toybox.Communications as Comm;
using Toybox.Graphics as G;
using Toybox.Lang as L;
using Toybox.PersistedContent as Pc;
using Toybox.System as Sys;
using Toybox.WatchUi as Ui;

class StrengthPilotApp extends App.AppBase {
    function initialize(){ AppBase.initialize(); }
    function getInitialView(){ var v=new StrengthPilotView(); return [v,new StrengthPilotInput(v)]; }
}
class StrengthPilotView extends Ui.View {
    var step=0;
    var painted=-1;
    var workout=null;
    var info="3 sett · benkpress";
    var left=0;var right=0;var top=0;var bottom=0;
    function initialize(){ View.initialize(); }
    function onHide(){ painted=-1; }
    function onShow(){ Ui.requestUpdate(); }
    function onUpdate(dc){
        var w=dc.getWidth();var h=dc.getHeight();var cx=w/2;
        dc.setColor(G.COLOR_WHITE,0x151210);dc.clear();
        dc.drawText(cx,h*26/100,G.FONT_SMALL,"STYRKEPRØVE",G.TEXT_JUSTIFY_CENTER);
        dc.setColor(0xbdc0c2,G.COLOR_TRANSPARENT);
        dc.drawText(cx,h*42/100,G.FONT_XTINY,info,G.TEXT_JUSTIFY_CENTER);
        var label=step==0?"Hent testøkt":step==1?"Hentar…":"Opne Garmin";
        left=w*18/100;right=w-left;top=h*57/100;bottom=top+44;
        dc.setColor(step==1?0x423b35:0xff9f4d,G.COLOR_TRANSPARENT);
        dc.fillRoundedRectangle(left,top,right-left,bottom-top,9);
        dc.setColor(step==1?G.COLOR_WHITE:0x151210,G.COLOR_TRANSPARENT);
        dc.drawText(cx,top+7,G.FONT_SMALL,label,G.TEXT_JUSTIFY_CENTER);
        painted=step;
    }
    function tap(x,y){
        if(x>=left&&x<right&&y>=top&&y<bottom){act();return true;}
        return false;
    }
    function act(){
        if(painted!=step||step==1){return;}
        if(step==0){
            step=1;workout=null;info="Syntetisk testøkt";Ui.requestUpdate();
            try{
                Comm.makeWebRequest("https://raw.githubusercontent.com/tibraxTIMB/Garasjegym/1c964b3e19d60ac08f1bebc9f2e8998dd09c63c3/handgelenk/nativwerk/pilot.fit",null,
                  {:method=>Comm.HTTP_REQUEST_METHOD_GET,:responseType=>Comm.HTTP_RESPONSE_CONTENT_TYPE_FIT},method(:loaded));
            }catch(e){ step=0;painted=-1;info="Nettfeil · prøv igjen";Ui.requestUpdate(); }
        }else if(workout!=null){
            // The OS owns the chooser. An opened chooser never means a saved activity.
            painted=-1;
            try{Sys.exitTo(workout.toIntent());}
            catch(e){info="Startfeil · prøv igjen";Ui.requestUpdate();}
        }
    }
    function loaded(code as L.Number,data as Null or L.Dictionary or L.String or Pc.Iterator) as Void {
        if(step!=1){return;}
        painted=-1;workout=null;
        try{
            if(code==200&&data instanceof Pc.Iterator){
                var item=data.next();
                if(item instanceof Pc.Workout&&item.getName().equals("NW BENCH PILOT")&&data.next()==null){
                    workout=item;step=2;info="Klar · 3 sett";
                }
            }
        }catch(e){}
        if(workout==null){step=0;info="Ikkje lasta · "+code.toString();}
        Ui.requestUpdate();
    }
}
class StrengthPilotInput extends Ui.BehaviorDelegate {
    var view;
    function initialize(v){BehaviorDelegate.initialize();view=v;}
    function onSelect(){view.act();return true;}
    function onTap(event){var pos=event.getCoordinates();return view.tap(pos[0],pos[1]);}
}
