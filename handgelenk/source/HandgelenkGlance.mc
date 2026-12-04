using Toybox.WatchUi as Ui;
using Toybox.Graphics as G;
using Toybox.Application as App;
using Toybox.Lang as L;
using Toybox.Time as Time;
using Toybox.Time.Gregorian as Calendar;

// Fenix native glance; no networking, sensor access, timer, full plan cache or tokens.
// The system opens the same HANDGELENK watch app on selection.
(:glance)
class HandgelenkGlance extends Ui.GlanceView {
    function initialize(){GlanceView.initialize();}
    function clipped(dc,x,y,font,value,color,width){
        var t=value;var n=t.length();
        while(n>0&&dc.getTextWidthInPixels(t,font)>width){
            n-=1;t=value.substring(0,n)+"...";
        }
        if(n==0){t="...";}
        if(width<=0||dc.getTextWidthInPixels(t,font)>width){return;}
        dc.setColor(color,G.COLOR_TRANSPARENT);
        dc.drawText(x,y,font,t,G.TEXT_JUSTIFY_LEFT|G.TEXT_JUSTIFY_VCENTER);
    }
    function onUpdate(dc){
        var w=dc.getWidth();var h=dc.getHeight();var left=6;var avail=w-12;
        dc.setColor(G.COLOR_BLACK,G.COLOR_BLACK);dc.clear();
        
        var main="GarasjeGym";var context="Ingen WOD lagra";var bottom="Lokal timer";
        var statusColor=0xAAAAAA;
        try{
            var d=Calendar.info(Time.now(),Time.FORMAT_SHORT);
            var day=d.year.format("%04d")+"-"+d.month.format("%02d")+"-"+d.day.format("%02d");
            var raw=App.Storage.getValue("hgGlancePlan1");
            if(raw!=null){
                var p=raw as L.Dictionary;
                main=p["title"];
                if(p["kind"].equals("daily")){
                    context=p["day"]!=null&&p["day"].equals(day)?"DAGENS WOD · LAGRA":"ELDRE DAGS-WOD";
                }else if(p["kind"].equals("assigned")){context="TILDELT · LAGRA";}
                else{context=p["scheduled"]==null?"KOMANDE · LAGRA":p["scheduled"]+" · LAGRA";}
            }
            var lr=App.Storage.getValue("hgGlanceLog1");
            if(lr!=null){
                var log=lr as L.Dictionary;var pending=log["pending"];
                if(log["fault"]==true){bottom="LOGG MA KONTROLLERAST";statusColor=0xFF5555;}
                else if(pending>0){bottom="GG VENTAR: "+pending.toString();statusColor=0xFFAA00;}
                else if(log["count"]>0){
                    if(raw==null){main=log["last"];context=log["incomplete"]==true?"SISTE · AVBROTE":"SISTE LOKALE OKT";}
                    var sec=log["seconds"];
                    bottom=log["count"].toString()+" LOKALT · "+(sec/60).format("%d")+"m";
                }else{bottom="INGEN LOKAL LOGG";}
            }
        }catch(e){main="GarasjeGym";context="STATUS UKJEND";bottom="KONTROLLER I APP";}
        // Glance has its own font scope; ordinary app fonts need not be present.
        var font=G.FONT_GLANCE;
        var line=dc.getFontHeight(font);
        if(line<=0){return;}
        if(h>=line*3+6){
            clipped(dc,left,h/6,font,context,0xFFAA00,avail);
            clipped(dc,left,h/2,font,main,G.COLOR_WHITE,avail);
            clipped(dc,left,h*5/6,font,bottom,statusColor,avail);
        }else if(h>=line*2+4){
            clipped(dc,left,h/4,font,main,G.COLOR_WHITE,avail);
            clipped(dc,left,h*3/4,font,statusColor==0xAAAAAA?context:bottom,statusColor==0xAAAAAA?0xFFAA00:statusColor,avail);
        }else if(h>=line){
            clipped(dc,left,h/2,font,main,G.COLOR_WHITE,avail);
        }
    }
}
