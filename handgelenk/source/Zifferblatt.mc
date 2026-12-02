using Toybox.Graphics as G;
using Toybox.Math as M;
// Native 260 x 260 Fenix 7 Pro MIP layout. Palette uses 64-colour RGB levels.
// All controls are visible, with corresponding physical-key alternatives.
class Zifferblatt {
    var accent=0xFFAA00;
    var dim=0xAAAAAA;
    var track=0x555555;
    var blue=0x00AAFF;
    var green=0x00FF55;
    var red=0xFF5555;
    function initialize() {}
    function text(dc,x,y,font,value,color) {
        dc.setColor(color,G.COLOR_TRANSPARENT);
        // Respect the actual width of the central circular display.
        var safe=value;var edge=maxValue(0,maxValue(y-130,130-y)+dc.getFontHeight(font)/2);var chord=edge>=125?20:(2*M.sqrt(15625-edge*edge)).toNumber();var width=maxValue(20,minValue(226,chord-2*maxValue(x-130,130-x)-8));
        if(dc.getTextWidthInPixels(safe,font)>width&&font!=G.FONT_XTINY){font=G.FONT_XTINY;}
        var n=safe.length();
        while(n>1&&dc.getTextWidthInPixels(safe,font)>width){n-=1;safe=value.substring(0,n)+"...";}
        dc.drawText(x,y,font,safe,G.TEXT_JUSTIFY_CENTER|G.TEXT_JUSTIFY_VCENTER);
    }
    function label(dc,y,value,color) {text(dc,130,y,G.FONT_XTINY,value,color);}
    function button(dc,x,y,w,h,value,active) {
        dc.setColor(active?accent:track,G.COLOR_TRANSPARENT);
        if(active) {dc.fillRoundedRectangle(x,y,w,h,12);}
        else {dc.drawRoundedRectangle(x,y,w,h,12);}
        var font=dc.getTextWidthInPixels(value,G.FONT_SMALL)>w-12?G.FONT_XTINY:G.FONT_SMALL;
        var t=value;var n=t.length();while(n>1&&dc.getTextWidthInPixels(t,font)>w-10){n-=1;t=value.substring(0,n)+"...";}
        dc.setColor(active?G.COLOR_BLACK:G.COLOR_WHITE,G.COLOR_TRANSPARENT);
        dc.drawText(x+w/2,y+h/2,font,t,G.TEXT_JUSTIFY_CENTER|G.TEXT_JUSTIFY_VCENTER);
    }
    function rule(dc,y) {
        dc.setColor(track,G.COLOR_TRANSPARENT);dc.drawLine(49,y,211,y);
    }
    function ring(dc,fraction,color) {
        dc.setColor(track,G.COLOR_TRANSPARENT);dc.setPenWidth(5);dc.drawCircle(130,130,122);
        dc.setColor(color,G.COLOR_TRANSPARENT);
        if(fraction>=0.999) {dc.drawCircle(130,130,122);}
        else if(fraction>0) {
            // Draw a segmented clockwise arc without angle wrap ambiguity.
            var segments=(fraction*60).toNumber();
            for(var i=0;i<segments;i+=1) {
                var a=(i*6-90)*M.PI/180.0;var b=((i+1)*6-90)*M.PI/180.0;
                dc.drawLine(130+122*M.cos(a),130+122*M.sin(a),130+122*M.cos(b),130+122*M.sin(b));
            }
        }
        dc.setPenWidth(1);
    }
    function render(dc,v,now) {
        dc.setColor(G.COLOR_BLACK,G.COLOR_BLACK);dc.clear();
        var e=v.engine;var screen=v.screen;
        var title=e.mode==6?"STYRKE":v.names[e.mode];
        if(screen==22){
            label(dc,27,"HANDGELENK",accent);
            dc.setColor(v.homeChoice==0?accent:track,G.COLOR_TRANSPARENT);
            if(v.homeChoice==0){dc.fillRoundedRectangle(36,48,188,60,15);}else{dc.drawRoundedRectangle(36,48,188,60,15);}
            label(dc,65,v.homeSubtitle(),v.homeChoice==0?G.COLOR_BLACK:accent);
            text(dc,130,87,G.FONT_SMALL,v.homeTitle(),v.homeChoice==0?G.COLOR_BLACK:G.COLOR_WHITE);
            var options=["HURTIGTIMER","HISTORIKK","INNSTILLINGAR"];
            for(var i=0;i<3;i+=1){button(dc,45,114+i*34,170,30,options[i],v.homeChoice==i+1);}
            label(dc,233,"UP/DOWN · START",dim);
        }else if(screen==23){
            label(dc,43,v.discardError?"FORKASTING FEILA":"FORKAST OKTA?",red);
            label(dc,76,"IKKJE LAGRA OKT",dim);
            label(dc,99,"INGEN NY GG-LOGG",dim);
            button(dc,48,125,164,38,v.discarding?"PROV IGJEN":"FORKAST",false);
            if(v.discardChoice==1||v.discarding){dc.setColor(red,G.COLOR_TRANSPARENT);dc.drawRoundedRectangle(48,125,164,38,12);}
            button(dc,48,171,164,36,"TILBAKE",v.discardChoice==0&&!v.discarding);
        }else if(screen==0) {
            label(dc,30,"HANDGELENK",accent);
            var n=v.names.size();
            button(dc,48,49,164,36,v.names[(e.mode+n-1)%n],false);
            dc.setColor(accent,G.COLOR_TRANSPARENT);dc.fillRoundedRectangle(20,90,220,64,9);
            text(dc,130,110,G.FONT_XTINY,"HURTIGTIMER",G.COLOR_BLACK);
            text(dc,130,135,G.FONT_MEDIUM,title,G.COLOR_BLACK);
            button(dc,48,160,164,36,v.names[(e.mode+1)%n],false);
            button(dc,45,202,83,28,"LOGG",false);
            button(dc,132,202,83,28,"GG WOD",false);
            label(dc,241,"BACK: HOVUDMENY",dim);
        } else if(screen==1) {
            label(dc,29,title,accent);
            button(dc,70,36,120,29,"TILBAKE",false);
            var value=e.minutes;var unit="MINUTT";var count=1;
            if(e.mode==1) {count=2;if(v.field==0){value=e.emomSets;unit="TAL SETT";}else{value=e.every;unit="SEK / SETT";}}
            if(e.mode==2||e.mode==3) {count=3;if(v.field==0){value=e.work;unit="ARBEID · SEK";}else if(v.field==1){value=e.rest;unit="KVILE · SEK";}else{value=e.slots;unit="TAL INTERVALL";}}
            label(dc,84,unit,dim);
            button(dc,20,102,56,56,"-",false);
            button(dc,184,102,56,56,"+",false);
            text(dc,130,130,G.FONT_LARGE,value.toString(),G.COLOR_WHITE);
            label(dc,166,(v.field+1).toString()+"/"+count.toString()+"  |  HALD: x5",dim);
            button(dc,45,180,170,36,v.field==count-1?"KLAR":"VIDARE",true);
        } else if(screen==2) {
            var elapsed=e.elapsed(now);var limit=e.limit();
            var rest=e.state==1&&(e.mode==2||e.mode==3)&&elapsed%((e.work+e.rest)*1000)>=e.work*1000;
            var color=rest?blue:accent;
            var progress=limit>0?minValue(1.0,elapsed.toFloat()/limit):0.0;
            if(e.prep) {progress=maxValue(0.0,minValue(1.0,(e.prepUntil-now)/3000.0));}
            if(!v.prefs.eco||e.prep){ring(dc,progress,color);}
            label(dc,33,v.program.active?v.program.plan["title"]:title,accent);
            label(dc,48,v.program.active?"DEL "+(v.program.partIndex+1).toString()+"/"+v.program.plan["parts"].size().toString():e.mode==6?"STYRKE · INDIVIDUELL":"HURTIGTIMER",dim);
            label(dc,66,e.prep?"GJER DEG KLAR":e.state==0?"KLAR":e.state==2?"PAUSE":rest?"KVILE":"ARBEID",color);
            var time=e.prep?e.displaySeconds(now).toString():v.mmss(e.displaySeconds(now));
            var font=G.FONT_NUMBER_HOT;
            if(dc.getTextWidthInPixels(time,font)>216) {font=G.FONT_NUMBER_MEDIUM;}
            if(dc.getTextWidthInPixels(time,font)>216) {font=G.FONT_LARGE;}
            if(dc.getFontHeight(font)>66){font=G.FONT_NUMBER_MEDIUM;}
            text(dc,130,108,font,time,G.COLOR_WHITE);
            var sub="RUNDAR "+e.lapCount().toString();
            if(e.mode==6) {sub="SETT "+e.lapCount().toString();}
            if(e.mode==1) {sub="INTERVALL "+minValue(e.emomSets,elapsed/(e.every*1000)+1).toString()+"/"+e.emomSets.toString();}
            if(e.mode==2||e.mode==3) {sub="INTERVALL "+minValue(e.slots,elapsed/((e.work+e.rest)*1000)+1).toString()+"/"+e.slots.toString();}
            if(v.program.active&&!v.program.part()["warm"]&&(e.mode==6||e.mode==1||e.mode==2||e.mode==3)){
                var st=v.program;var item=st.currentItem();var nm=item["name"];
                text(dc,130,145,G.FONT_SMALL,nm.substring(0,minValue(21,nm.length())),color);
                label(dc,162,(st.repsKnown?st.reps.toString():"?")+" REPS · "+st.kgText(),G.COLOR_WHITE);
            }else{text(dc,130,151,G.FONT_SMALL,sub,color);}
            label(dc,v.program.active&&!v.program.part()["warm"]&&(e.mode==6||e.mode==1||e.mode==2||e.mode==3)?178:169,!v.storageOk?"LOKAL FEIL":v.program.active&&v.program.part()["warm"]?"OPPVARMING":v.pulse==null?v.fit.status:v.pulse.toString()+" BPM",!v.storageOk?red:dim);
            if(e.prep) {if(v.touchTraining){button(dc,65,188,130,30,"AVBRYT",false);}else{label(dc,194,"START: AVBRYT",dim);}}
            else if(e.state==0) {button(dc,47,177,166,34,"START",true);button(dc,78,213,104,26,"TILBAKE",false);}
            else if(e.state==2) {button(dc,47,177,166,34,"FORTSET",true);button(dc,78,213,104,26,"VAL",false);}
            else if(v.touchTraining) {button(dc,45,188,84,30,e.mode==6||v.program.active&&e.mode==1?"SETT":"RUNDE",true);button(dc,132,188,83,30,"PAUSE",false);label(dc,230,"SVEIP: PULS / TID",dim);}
            else {label(dc,198,v.program.active&&v.program.quickEligible()?"LAP: SETT FERDIG":"LAP: "+(e.mode==6||v.program.active&&e.mode==1?"SETT":"RUNDE"),color);label(dc,217,"START: PAUSE",dim);}
        } else if(screen==11) {
            var pw=v.pulswerk;var zone=pw.zone();
            var colors=[dim,blue,0x00AA55,green,accent,red,red];
            var color=zone<0?G.COLOR_WHITE:colors[zone];
            label(dc,34,"PULSWERK",accent);
            var ztext=zone<0?(pw.current==null?"VENTAR PA PULS":"SONE UKJEND"):zone==0?"UNDER SONE 1":zone==6?"OVER SONE 5":"SONE "+zone.toString();
            if(e.state==2){ztext="PAUSE";}
            label(dc,55,ztext,color);
            text(dc,130,94,G.FONT_NUMBER_HOT,pw.bpm(pw.current),color);
            label(dc,130,"BPM",dim);
            // Last 60 active one-second observations; fixed 40–220 bpm scale, gaps are not interpolated.
            dc.setColor(track,G.COLOR_TRANSPARENT);dc.drawLine(48,169,212,169);
            dc.drawLine(48,136,212,136);
            dc.setColor(red,G.COLOR_TRANSPARENT);dc.setPenWidth(2);
            for(var i=1;i<pw.samples.size();i+=1){
                var a=pw.samples[i-1];var b=pw.samples[i];
                if(a!=null && b!=null){
                    var x1=48+(i-1)*164/59;var x2=48+i*164/59;
                    var y1=169-(minValue(220,maxValue(40,a))-40)*33/180;
                    var y2=169-(minValue(220,maxValue(40,b))-40)*33/180;
                    dc.drawLine(x1,y1,x2,y2);
                }
            }
            dc.setPenWidth(1);
            label(dc,184,pw.restChange==null?"SNITT "+pw.bpm(pw.average)+"   MAKS "+pw.bpm(pw.maximum):"KVILE "+pw.restChange.toString()+" BPM / "+pw.restSeconds.toString()+"s",dim);
            button(dc,65,193,130,36,"TIMER",true);
        } else if(screen==3) {
            label(dc,33,"RUNDETIDER",accent);
            var n=e.lapCount();var last=maxValue(0,n-v.lapScroll);var first=maxValue(0,last-3);
            if(n==0) {text(dc,130,116,G.FONT_SMALL,"Ingen rundar",dim);}
            for(var i=first;i<last;i+=1) {
                var prev=i==0?0:e.laps[i-1];
                var y=76+(i-first)*38;
                text(dc,68,y,G.FONT_SMALL,(i+1).toString(),accent);
                text(dc,152,y,G.FONT_MEDIUM,v.mmss(e.laps[i]-prev),G.COLOR_WHITE);
                rule(dc,y+17);
            }
            var delta=v.ghostDelta();
            label(dc,177,delta==null?n.toString()+" REGISTRERTE":"GHOST "+(delta>0?"+":"")+delta.toString()+" sek",delta==null?dim:delta>0?accent:green);
            button(dc,65,193,130,36,"TIMER",true);
        } else if(screen==4) {
            label(dc,48,"AVSLUTT OKTA",red);
            text(dc,130,88,G.FONT_MEDIUM,v.mmss(e.elapsed(now)/1000),G.COLOR_WHITE);
            label(dc,109,"VIDARE TIL RESULTAT",dim);
            button(dc,48,125,164,38,"AVSLUTT DEL",true);
            button(dc,48,171,164,36,"TILBAKE",false);
        } else if(screen==5) {
            label(dc,38,v.finishReason.equals("interrupted")?"AVBROTE":"FERDIG",accent);
            text(dc,130,89,G.FONT_NUMBER_MEDIUM,v.mmss(v.program.active?v.program.totalSeconds():e.accumulated/1000),G.COLOR_WHITE);
            text(dc,130,128,G.FONT_SMALL,v.program.active?v.program.results.size().toString()+" DELAR":e.lapCount().toString()+(e.mode==6?" SETT":" RUNDAR"),accent);
            label(dc,151,v.fit.status,v.fit.status.equals("FIT LAGRA")?green:accent);
            label(dc,170,v.storageOk?"LOKALT LAGRA":"LAGRINGSFEIL",v.storageOk?green:red);
            if(v.program.active){label(dc,183,v.bridge.status,dim);}else if(v.recordNotice!=null){label(dc,183,"NY LOKAL BESTE",green);}else if(e.mode==6){label(dc,183,v.fit.detailsStatus,dim);}
            button(dc,56,193,148,36,v.fit.needsSave()||!v.storageOk?"PROV IGJEN":"NY OKT",true);
        } else if(screen==6) {
            label(dc,33,"PERSONLEG OPPSETT",accent);
            var names=["TOUCH","SIGNAL","ENERGI"];
            for(var k=0;k<3;k+=1){var y=65+k*40;label(dc,y-5,names[k],dim);button(dc,40,y+3,180,30,v.prefs.value(k),v.prefRow==k);}
            label(dc,183,v.prefs.saved?"LOKALT LAGRA":"IKKJE LAGRA",v.prefs.saved?dim:red);
            button(dc,65,193,130,36,"TILBAKE",false);
        } else if(screen==7) {
            label(dc,32,"LAGRE SETT "+(v.strength.rows.size()+1).toString(),accent);
            var st=v.strength;
            var values=[st.exercises[st.exercise],st.reps.toString()+" REPS",st.kgText(st.load)];
            for(var k=0;k<3;k+=1){
                var y=56+k*42;
                button(dc,34,y,38,35,"-",false);
                button(dc,188,y,38,35,"+",false);
                text(dc,130,y+17,G.FONT_XTINY,values[k],v.editField==k?accent:G.COLOR_WHITE);
            }
            button(dc,50,190,160,35,"LAGRE SETT",true);
            label(dc,234,"START: VIDARE · BACK",dim);
        } else if(screen==8) {
            label(dc,30,"ACTA · LOKAL LOGG",accent);
            var count=v.journal.count();var row=v.selectedHistory();
            if(v.archiveFault){label(dc,43,"LAGRINGSFEIL",red);}
            button(dc,70,52,120,31,"NYARE",false);
            if(row!=null){
                text(dc,130,105,G.FONT_MEDIUM,row["mode"],G.COLOR_WHITE);
                text(dc,130,136,G.FONT_LARGE,v.mmss(row["seconds"]),accent);
                label(dc,157,row["syncState"]!=null&&row["syncState"].equals("pending")?"GG VENTAR":row["syncState"]!=null&&row["syncState"].equals("synced")?"GG LAGRA":row["reason"].equals("interrupted")?"AVBROTE":row["fitStatus"],dim);
            }else{text(dc,130,120,G.FONT_SMALL,"Ingen lokal logg",dim);}
            button(dc,70,171,120,31,"ELDRE",false);
            button(dc,70,207,120,30,"TILBAKE",false);
            label(dc,246,count.toString()+"/12 LOKALT",count>=12&&!v.journal.canStart()?red:dim);
        } else if(screen==9) {
            var row=v.selectedHistory();
            label(dc,31,"OKTDETALJ",accent);
            button(dc,70,55,120,30,"FORRIGE",false);
            if(row!=null){
                var items=row["sets"];
                if(items.size()>0){
                    var set=items[v.detailPos];
                    label(dc,98,(v.detailPos+1).toString()+"/"+items.size().toString(),dim);
                    text(dc,130,120,G.FONT_SMALL,v.strength.exercises[set[0]],G.COLOR_WHITE);
                    text(dc,130,145,G.FONT_MEDIUM,set[1].toString()+" x "+v.strength.kgText(set[2]),accent);
                }else{
                    text(dc,130,115,G.FONT_MEDIUM,v.mmss(row["seconds"]),G.COLOR_WHITE);
                    label(dc,143,row["laps"].size().toString()+" RUNDAR",accent);
                }
            }
            button(dc,70,166,120,29,"NESTE",false);
            button(dc,57,199,146,31,"SLETT LOKALT",false);
            label(dc,240,"START: SLETT · BACK",dim);
        } else if(screen==10) {
            label(dc,48,"SLETT LOKAL KOPI?",red);
            label(dc,85,"GARMIN ER UENDRA",dim);
            label(dc,105,"KAN IKKJE ANGRA",dim);
            button(dc,48,125,164,38,"SLETT",v.deleteChoice==1);
            button(dc,48,171,164,36,"TILBAKE",v.deleteChoice==0);
        } else if(screen==12){
            label(dc,30,"GG WOD · BIBLIOTEK",accent);
            button(dc,70,52,120,31,"FORRIGE",false);
            var p=v.bridge.planAt(v.programIndex);
            if(p!=null){
                label(dc,100,p["kind"].equals("daily")?(v.bridge.cachedDay!=null&&v.bridge.cachedDay.equals(v.bridge.day())?"DAGENS":"ELDRE DAGS-WOD"):p["kind"].equals("assigned")?"TILDELT":p["kind"].equals("upcoming")?"KOMANDE":"BIBLIOTEK",accent);
                text(dc,130,126,G.FONT_SMALL,p["title"].substring(0,minValue(22,p["title"].length())),G.COLOR_WHITE);
                label(dc,151,p["scheduledDate"]!=null?p["scheduledDate"]:(v.programIndex+1).toString()+"/"+v.bridge.count().toString()+" · START: VEL",dim);
            }else{label(dc,124,v.bridge.count()==0?"INGEN LAGRA WOD":"OPPDATER WOD",dim);}
            button(dc,70,171,120,31,"NESTE",false);
            button(dc,65,207,130,30,"OPPDATER",v.programIndex>=v.bridge.count());
            label(dc,244,"BACK · "+v.bridge.status,dim);
        } else if(screen==13||screen==16){
            var b=v.program.part();var items=b["items"];var item=items[v.itemIndex];
            label(dc,30,"DEL "+(v.program.partIndex+1).toString()+" · "+b["format"],accent);
            button(dc,70,55,120,30,"FORRIGE",false);
            label(dc,97,(v.itemIndex+1).toString()+"/"+items.size().toString(),dim);
            text(dc,130,120,G.FONT_SMALL,item["name"].substring(0,minValue(24,item["name"].length())),G.COLOR_WHITE);
            label(dc,146,v.program.detailLine(v.itemIndex,v.dosePage),accent);
            label(dc,160,(v.dosePage+1).toString()+"/"+v.program.detailPages(v.itemIndex).toString()+" · UP/DOWN",dim);
            button(dc,70,167,120,28,"NESTE",false);
            button(dc,57,199,146,32,screen==13?"START OKT":"TIMER",true);
            label(dc,242,screen==13?"BACK: WOD":"UP/DOWN: BLA",dim);
        } else if(screen==14){
            label(dc,35,"DEL FERDIG",green);
            text(dc,130,105,G.FONT_LARGE,(v.program.partIndex+1).toString()+"/"+v.program.plan["parts"].size().toString(),G.COLOR_WHITE);
            var sec=v.transitionUntil>0?maxValue(0,(v.transitionUntil-now+999)/1000):0;
            label(dc,150,sec>0?"KVILE "+v.mmss(sec):"KLAR FOR NESTE",accent);
            button(dc,65,193,130,36,"NESTE DEL",sec==0);
            label(dc,242,"BACK: AVSLUTT",dim);
        } else if(screen==15){
            label(dc,31,"STADFEST AMRAP",accent);
            var values=[v.program.rounds.toString(),v.program.extra.toString()];
            for(var k=0;k<2;k+=1){
                var y=65+k*63;label(dc,y-10,k==0?"RUNDAR":"EKSTRA REPS",dim);
                button(dc,34,y,38,40,"-",false);button(dc,188,y,38,40,"+",false);
                text(dc,130,y+20,G.FONT_MEDIUM,values[k],v.resultField==k?accent:G.COLOR_WHITE);
            }
            button(dc,65,193,130,36,"STADFEST",true);
        } else if(screen==17||screen==21){
            label(dc,32,screen==21?"JUSTERT NESTE SETT":"STADFEST SETT",accent);
            var st=v.program;var name=st.currentItem()["name"];
            var values=[name.substring(0,minValue(14,name.length())),(st.repsKnown?st.reps.toString():"VEL REPS")+" REPS",st.kgText()];
            for(var k=0;k<3;k+=1){
                var y=56+k*42;
                button(dc,34,y,38,35,"-",false);button(dc,188,y,38,35,"+",false);
                text(dc,130,y+17,G.FONT_XTINY,values[k],v.editField==k?accent:G.COLOR_WHITE);
            }
            button(dc,50,190,160,35,screen==21?"BRUK DOSERING":"LAGRE SETT",true);
            label(dc,234,"START: OK · BACK: NEI",dim);
        } else if(screen==18){
            label(dc,48,"AVBRYT HEILE OKTA?",red);
            label(dc,85,"AVSLUTT UTAN LAGRING",dim);
            label(dc,105,"VEL FORKAST VIDARE",dim);
            button(dc,48,125,164,38,"AVBRYT OKT",true);
            button(dc,48,171,164,36,"TILBAKE",false);
        }else if(screen==19){
            label(dc,33,"PAUSE · VAL",accent);
            var options=v.pauseOptions();var first=v.pauseWindow();
            for(var i=0;i<3&&first+i<options.size();i+=1){button(dc,45,58+i*48,170,42,options[first+i],v.pauseChoice==first+i);}
            label(dc,209,(v.pauseChoice+1).toString()+"/"+options.size().toString(),dim);
            label(dc,232,"BACK: TIMER",dim);
        }else if(screen==20){
            label(dc,34,"ACTA · STADFEST",accent);
            text(dc,130,85,G.FONT_NUMBER_MEDIUM,v.mmss(v.program.active?v.program.totalSeconds():e.accumulated/1000),G.COLOR_WHITE);
            label(dc,121,v.program.active?v.program.results.size().toString()+" DELAR":v.names[e.mode],dim);
            text(dc,130,148,G.FONT_MEDIUM,(v.program.active?v.program.totalSets():e.lapCount()).toString()+(e.mode==6||v.program.active?" SETT":" RUNDAR"),accent);
            button(dc,46,174,168,30,"LAGRE OKT",v.reviewChoice==0);
            button(dc,65,209,130,30,"FORKAST",v.reviewChoice==1);
        }
    }
}
