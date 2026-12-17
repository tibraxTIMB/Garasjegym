using Toybox.Graphics as G;
using Toybox.Math as M;
// PIXELWERK: 260-unit logical geometry; HgCanvas scales native drawing and metrics to the actual round display.
// All controls are visible, with corresponding physical-key alternatives.
class Zifferblatt {
    var accent=0xFFAA00; // MIP-safe warm orange; no unsupported gradients
    var dim=0xAAAAAA;
    var track=0x555555;
    var blue=0x00AAFF;
    var green=0x00FF55;
    var red=0xFF5555;
    function initialize() {}
    // MIP instrument typography: fixed slots, measured strings, no animation dependency.
    function meta(dc,y,value,color){boundedText(dc,130,y,G.FONT_SMALL,value,color,220,24);}
    function trainingTitle(dc,y,value,color){boundedText(dc,130,y,G.FONT_MEDIUM,value,color,224,y>=147?28:22);}
    function trainingDose(dc,y,value,color){boundedText(dc,130,y,G.FONT_SMALL,value,color,220,21);}
    function timerHeader(dc,v,title){
        var hr=v.bridge.designValue("showPulse",true)&&v.engine.state==1? (v.pulse==null?" · -- bpm":" · "+v.pulse.toString()+" bpm"):"";
        boundedText(dc,130,27,G.FONT_SMALL,title+hr,G.COLOR_WHITE,212,22);
    }
    function pulseMark(dc,x,y,color){
        dc.setColor(color,G.COLOR_TRANSPARENT);dc.setPenWidth(2);
        dc.drawLine(x-9,y,x-4,y);dc.drawLine(x-4,y,x-1,y-5);dc.drawLine(x-1,y-5,x+2,y+5);dc.drawLine(x+2,y+5,x+5,y);dc.drawLine(x+5,y,x+9,y);dc.setPenWidth(1);
    }
    function progressBar(dc,y,share,color){
        var x=57;var w=146;dc.setColor(track,G.COLOR_TRANSPARENT);dc.setPenWidth(4);dc.drawLine(x,y,x+w,y);
        if(share>0){dc.setColor(color,G.COLOR_TRANSPARENT);dc.drawLine(x,y,x+w*minValue(1.0,share),y);}dc.setPenWidth(1);
    }
    function safeWidth(dc,x,y,font) {
        var edge=maxValue(y-130,130-y)+dc.getFontHeight(font)/2.0;
        var chord=edge>=125?0:(2*M.sqrt(15625-edge*edge)).toNumber();
        return maxValue(0,minValue(226,chord-2*maxValue(x-130,130-x)-8));
    }
    function text(dc,x,y,font,value,color) {
        boundedText(dc,x,y,font,value,color,226,260);
    }
    function boundedText(dc,x,y,font,value,color,cap,maxHeight){
        dc.setColor(color,G.COLOR_TRANSPARENT);
        // Garmin's smallest native text is 19px on the two target devices.
        // Never silently drop a label because a legacy slot was smaller than this.
        maxHeight=maxValue(maxHeight,dc.getFontHeight(G.FONT_XTINY));
        var safe=value;var width=minValue(cap,safeWidth(dc,x,y,font));
        if((dc.getTextWidthInPixels(safe,font)>width||dc.getFontHeight(font)>maxHeight)&&font!=G.FONT_SMALL&&font!=G.FONT_TINY&&font!=G.FONT_XTINY){font=G.FONT_SMALL;width=minValue(cap,safeWidth(dc,x,y,font));}
        if((dc.getTextWidthInPixels(safe,font)>width||dc.getFontHeight(font)>maxHeight)&&font==G.FONT_SMALL){font=G.FONT_TINY;width=minValue(cap,safeWidth(dc,x,y,font));}
        if((dc.getTextWidthInPixels(safe,font)>width||dc.getFontHeight(font)>maxHeight)&&font!=G.FONT_XTINY){font=G.FONT_XTINY;width=minValue(cap,safeWidth(dc,x,y,font));}
        var n=safe.length();
        while(n>0&&dc.getTextWidthInPixels(safe,font)>width){n-=1;safe=value.substring(0,n)+"…";}
        if(width<=0||dc.getFontHeight(font)>maxHeight||dc.getTextWidthInPixels(safe,font)>width){return;}
        dc.drawText(x,y,font,safe,G.TEXT_JUSTIFY_CENTER|G.TEXT_JUSTIFY_VCENTER);
    }
    function label(dc,y,value,color) {boundedText(dc,130,y,G.FONT_XTINY,value,color,226,18);}
    function heading(dc,y,value,color){boundedText(dc,130,y,G.FONT_SMALL,value,color,210,26);}
    function foot(dc,y,value){boundedText(dc,130,y,G.FONT_TINY,value,dim,180,18);}
    function actionColor(value){
        if(value.equals("FORKAST")||value.equals("Forkast")||value.equals("Forkast økt")||value.equals("Slett")||value.equals("Prøv igjen")){return red;}
        return accent;
    }
    function button(dc,x,y,w,h,value,active) {
        var cx=x+w/2;var cy=y+h/2;
        var font=G.FONT_SMALL;
        var width=minValue(w-12,safeWidth(dc,cx,cy,font));
        if(dc.getTextWidthInPixels(value,font)>width||dc.getFontHeight(font)>h-4){font=G.FONT_TINY;width=minValue(w-12,safeWidth(dc,cx,cy,font));}
        if(dc.getTextWidthInPixels(value,font)>width||dc.getFontHeight(font)>h-4){font=G.FONT_XTINY;width=minValue(w-12,safeWidth(dc,cx,cy,font));}
        var t=value;var n=t.length();while(n>0&&dc.getTextWidthInPixels(t,font)>width){n-=1;t=value.substring(0,n)+"…";}
        if(dc.getTextWidthInPixels(t,font)>width){return;}
        if(value.equals("+")||value.equals("-")){
            var radius=minValue(minValue(w,h)/2-3,maxValue(0,122-M.sqrt((cx-130)*(cx-130)+(cy-130)*(cy-130)).toNumber()));
            if(radius<9){return;}
            dc.setColor(track,G.COLOR_TRANSPARENT);dc.drawCircle(cx,cy,radius);
            dc.setColor(active?accent:G.COLOR_WHITE,G.COLOR_TRANSPARENT);
            dc.setPenWidth(2);dc.drawLine(cx-6,cy,cx+6,cy);
            if(value.equals("+")){dc.drawLine(cx,cy-6,cx,cy+6);}
            dc.setPenWidth(1);return;
        }
        if(active){
            // Compact capsule follows label width, not the entire screen.
            var ph=minValue(h-2,dc.getFontHeight(font)+10);
            var dy=maxValue(cy-130,130-cy)+ph/2.0;
            var chord=dy>=124?0:2*M.sqrt(124*124-dy*dy).toNumber()-2*maxValue(cx-130,130-cx);
            var pill=minValue(minValue(w-4,dc.getTextWidthInPixels(t,font)+26),chord);
            if(pill>=dc.getTextWidthInPixels(t,font)+4){
                dc.setColor(actionColor(value),G.COLOR_TRANSPARENT);
                dc.fillRoundedRectangle(cx-pill/2,cy-ph/2,pill,ph,minValue(ph,pill)/2);
            }else{
                // If a safe capsule cannot fit, retain high-contrast text rather than clip.
                dc.setColor(actionColor(value),G.COLOR_TRANSPARENT);
                dc.drawText(cx,cy,font,t,G.TEXT_JUSTIFY_CENTER|G.TEXT_JUSTIFY_VCENTER);return;
            }
        }
        dc.setColor(active?G.COLOR_BLACK:G.COLOR_WHITE,G.COLOR_TRANSPARENT);
        dc.drawText(cx,cy,font,t,G.TEXT_JUSTIFY_CENTER|G.TEXT_JUSTIFY_VCENTER);
    }
    // A single strong focus capsule, aligned to the circular safe area.
    // No competing decoration: the selected row is the obvious START action.
    function focusRow(dc,y,value,active){
        var half=minValue(85,focusHalf(y));
        var edge=maxValue(y-130,130-y)+12;
        half=minValue(half,maxValue(0,M.sqrt(maxValue(0,122*122-edge*edge)).toNumber()-2));
        var color=active?G.COLOR_BLACK:G.COLOR_WHITE;
        var font=G.FONT_SMALL;
        var width=minValue(half*2-18,safeWidth(dc,130,y,font));
        if(dc.getFontHeight(font)>20||dc.getTextWidthInPixels(value,font)>width){font=G.FONT_TINY;width=minValue(half*2-18,safeWidth(dc,130,y,font));}
        if(dc.getFontHeight(font)>22||dc.getTextWidthInPixels(value,font)>width){font=G.FONT_XTINY;width=minValue(half*2-18,safeWidth(dc,130,y,font));}
        var t=value;var n=t.length();
        while(n>0&&dc.getTextWidthInPixels(t,font)>width){n-=1;t=value.substring(0,n)+"…";}
        if(width<=0||dc.getTextWidthInPixels(t,font)>width){return;}
        if(dc.getFontHeight(font)>22){return;}
        if(active){
            dc.setColor(actionColor(value),G.COLOR_TRANSPARENT);
            dc.fillRoundedRectangle(130-half,y-12,half*2,24,12);
        }
        dc.setColor(color,G.COLOR_TRANSPARENT);
        dc.drawText(130,y,font,t,G.TEXT_JUSTIFY_CENTER|G.TEXT_JUSTIFY_VCENTER);
    }
    // Hero title is measured inside its card, rather than the entire display.
    function heroTitle(dc,value,color){
        var font=G.FONT_SMALL;var width=150;
        if(dc.getFontHeight(font)>22){font=G.FONT_TINY;}
        if(dc.getFontHeight(font)>22){font=G.FONT_XTINY;}
        if(dc.getTextWidthInPixels(value,G.FONT_TINY)<=width&&dc.getFontHeight(G.FONT_TINY)<=28){
            boundedText(dc,130,83,G.FONT_TINY,value,color,width,28);return;
        }
        if(dc.getTextWidthInPixels(value,font)<=width){
            boundedText(dc,130,82,font,value,color,width,22);return;
        }
        var end=value.length();var cut=0;
        while(end>0&&dc.getTextWidthInPixels(value.substring(0,end),font)>width){end-=1;}
        for(var i=1;i<=end;i+=1){if(value.substring(i-1,i).equals(" ")){cut=i;}}
        if(cut==0){cut=maxValue(1,end);}
        boundedText(dc,130,72,font,value.substring(0,cut),color,width,20);
        if(cut<value.length()){boundedText(dc,130,92,font,value.substring(cut,value.length()),color,width,20);}
    }
    function focusHalf(y){
        var dy=y-130;
        return minValue(102,maxValue(16,M.sqrt(maxValue(0,112*112-dy*dy)).toNumber()));
    }
    function pager(dc,y,index,count){
        if(count<2){return;}
        // Limit dots for long collections; show a numeric counter instead.
        if(count>8){label(dc,y,(index+1).toString()+" / "+count.toString(),dim);return;}
        for(var i=0;i<count;i+=1){
            dc.setColor(i==index?accent:track,G.COLOR_TRANSPARENT);
            dc.fillCircle(130+(i-(count-1)/2.0)*12,y,i==index?3:2);
        }
    }
    function fieldValue(dc,y,value,active){
        var color=active?accent:G.COLOR_WHITE;
        boundedText(dc,130,y,G.FONT_MEDIUM,value,color,108,30);
        if(active){
            dc.setColor(accent,G.COLOR_TRANSPARENT);
            dc.drawLine(118,y+18,142,y+18);
        }
    }
    function phaseFraction(e,now){
        var elapsed=e.elapsed(now);
        if(e.prep){return maxValue(0.0,minValue(1.0,(e.prepUntil-now)/(e.prepMillis*1.0)));}
        if(e.state==3){return 0.0;}
        if(e.mode==1&&e.every>0){
            return maxValue(0.0,minValue(1.0,1.0-(elapsed%(e.every*1000))/(e.every*1000.0)));
        }
        if((e.mode==2||e.mode==3)&&e.work>0){
            var pos=elapsed%((e.work+e.rest)*1000);
            if(pos<e.work*1000){return 1.0-pos/(e.work*1000.0);}
            if(e.rest>0){return 1.0-(pos-e.work*1000)/(e.rest*1000.0);}
            return 0.0;
        }
        var limit=e.limit();
        return limit>0?maxValue(0.0,minValue(1.0,1.0-elapsed/(limit*1.0))):0.0;
    }
    function phaseRest(e,now){
        return (e.state==1||e.state==2)&&(e.mode==2||e.mode==3)&&e.work>0&&e.elapsed(now)%((e.work+e.rest)*1000)>=e.work*1000;
    }
    function timerNumber(dc,y,value,color){
        var font=G.FONT_NUMBER_HOT;
        if(dc.getFontHeight(font)>66||dc.getTextWidthInPixels(value,font)>safeWidth(dc,130,y,font)){font=G.FONT_NUMBER_MEDIUM;}
        if(dc.getFontHeight(font)>66||dc.getTextWidthInPixels(value,font)>safeWidth(dc,130,y,font)){font=G.FONT_NUMBER_MILD;}
        if(dc.getFontHeight(font)>66||dc.getTextWidthInPixels(value,font)>safeWidth(dc,130,y,font)){font=G.FONT_LARGE;}
        text(dc,130,y,font,value,color);
    }
    function arrow(dc,x,y,up,color){
        dc.setColor(color,G.COLOR_TRANSPARENT);dc.setPenWidth(2);
        var d=up?-1:1;
        dc.drawLine(x-6,y-d*2,x,y+d*4);dc.drawLine(x,y+d*4,x+6,y-d*2);
        dc.setPenWidth(1);
    }
    function verdict(dc,y,positive,color){
        dc.setColor(color,G.COLOR_TRANSPARENT);dc.setPenWidth(2);
        dc.drawCircle(130,y,13);
        if(positive){dc.drawLine(123,y,128,y+5);dc.drawLine(128,y+5,138,y-5);}
        else{dc.drawLine(124,y-6,136,y+6);dc.drawLine(136,y-6,124,y+6);}
        dc.setPenWidth(1);
    }
    // Wrap long titles at a word boundary, using measured native font widths.
    function titlePair(dc,y,value,color){
        var font=G.FONT_MEDIUM;
        if(dc.getFontHeight(font)<=28&&dc.getTextWidthInPixels(value,font)<=safeWidth(dc,130,y,font)){
            text(dc,130,y,font,value,color);return;
        }
        // Fit the complete title at native TINY/XTINY before wrapping.
        font=G.FONT_TINY;
        if(dc.getFontHeight(font)<=28&&dc.getTextWidthInPixels(value,font)<=safeWidth(dc,130,y,font)){boundedText(dc,130,y,font,value,color,226,28);return;}
        font=G.FONT_XTINY;
        if(dc.getTextWidthInPixels(value,font)<=safeWidth(dc,130,y,font)){boundedText(dc,130,y,font,value,color,226,22);return;}
        var width=minValue(safeWidth(dc,130,y-12,font),safeWidth(dc,130,y+12,font));
        var end=value.length();var cut=0;
        while(end>0&&dc.getTextWidthInPixels(value.substring(0,end),font)>width){end-=1;}
        for(var i=1;i<=end;i+=1){if(value.substring(i-1,i).equals(" ")){cut=i;}}
        if(cut==0){cut=maxValue(1,end);}
        boundedText(dc,130,y-12,font,value.substring(0,cut),color,226,22);
        if(cut<value.length()){boundedText(dc,130,y+12,font,value.substring(cut,value.length()),color,226,22);}
    }
    function phoneMark(dc,x,y,connected){
        dc.setColor(connected?green:dim,G.COLOR_TRANSPARENT);
        dc.drawRoundedRectangle(x-4,y-7,8,14,2);dc.fillCircle(x,y+4,1);
        if(!connected){dc.drawLine(x-7,y+7,x+7,y-7);}
    }
    // Venu: a visible full target, not a label-sized capsule over a larger hitbox.
    // Call only with round-screen-safe shared or existing button rectangles.
    function fullTarget(dc,r,value,active,danger){
        var radius=minValue(14,idiv(r[3],2));
        var col=danger?red:accent;
        dc.setColor(active?col:track,G.COLOR_TRANSPARENT);
        if(active){dc.fillRoundedRectangle(r[0],r[1],r[2],r[3],radius);}
        else{dc.drawRoundedRectangle(r[0],r[1],r[2],r[3],radius);}
        boundedText(dc,r[0]+r[2]/2,r[1]+r[3]/2,G.FONT_SMALL,value,active?G.COLOR_BLACK:danger?red:G.COLOR_WHITE,r[2]-10,r[3]-4);
    }
    function liveButton(dc,id,value,active){
        var r=hgRect(id);
        if(id==0||id==1){
            // Full visible touch target, same rectangle used by hgHit.
            // Completed-set text is passive; the pause action remains available.
            if(id==0&&value.equals("Alle sett")){
                boundedText(dc,r[0]+r[2]/2,r[1]+r[3]/2,G.FONT_XTINY,value,green,r[2]-10,19);return;
            }
            dc.setColor(active?accent:track,G.COLOR_TRANSPARENT);
            if(active){dc.fillRoundedRectangle(r[0],r[1],r[2],r[3],14);}
            else{dc.drawRoundedRectangle(r[0],r[1],r[2],r[3],14);}
            boundedText(dc,r[0]+r[2]/2,r[1]+r[3]/2,G.FONT_SMALL,value,active?G.COLOR_BLACK:G.COLOR_WHITE,r[2]-8,r[3]-8);
            return;
        }
        if(hgSimpleProfile()){fullTarget(dc,r,value,active,false);}
        else{button(dc,r[0],r[1],r[2],r[3],value,active);}
    }
    function rule(dc,y) {
        dc.setColor(track,G.COLOR_TRANSPARENT);dc.drawLine(49,y,211,y);
    }
    // Native arc primitive avoids 120 per-frame trigonometric line segments.
    function ring(dc,fraction,color) {
        dc.setColor(track,G.COLOR_TRANSPARENT);dc.setPenWidth(5);dc.drawCircle(130,130,122);
        dc.setColor(color,G.COLOR_TRANSPARENT);
        var degrees=minValue(360,maxValue(0,(fraction*360).toNumber()));
        if(degrees>=360){dc.drawCircle(130,130,122);}
        else if(degrees>0){dc.drawArc(130,130,122,G.ARC_CLOCKWISE,90,(450-degrees)%360);}
        dc.setPenWidth(1);
    }
    function compactCommand(value){
        if(value.equals("Øvingsoversikt")){return "Øvingar";}
        if(value.equals("Rundar / sett")){return "Rundar / sett";}
        if(value.equals("Neste øving / dose")){return "Neste øving";}
        if(value.equals("Førre øving / dose")){return "Førre øving";}
        if(value.equals("Klokka mi")){return "Klokka mi";}
        return value;
    }
    function editorButtons(dc,field,result){
        var a=hgEditorRect(field,-1,result);var b=hgEditorRect(field,1,result);
        button(dc,a[0],a[1],a[2],a[3],"-",false);
        button(dc,b[0],b[1],b[2],b[3],"+",false);
    }
    // Resolve only schedules that are unambiguous in the existing wire plan.
    function slotMatches(value,slot){
        if(value==null){return false;}
        var number=0;var seen=false;var valid=true;
        for(var i=0;i<=value.length();i+=1){
            var ch=i==value.length()?",":value.substring(i,i+1);
            if(ch.equals(",")||ch.equals(";")||ch.equals("/")||ch.equals(" ")||ch.equals("\t")||ch.equals("\n")||ch.equals("\r")){
                if(seen&&valid&&number==slot){return true;}
                number=0;seen=false;valid=true;
            }else{
                var digit="0123456789".find(ch);
                if(digit==null){valid=false;}else{seen=true;number=minValue(100000,number*10+digit);}
            }
        }
        return false;
    }
    function plannedRows(part,e,now){
        var rows=part["items"];var n=rows.size();var out=[];
        if(n<1){return out;}
        if(e.mode==1&&e.every>0&&e.emomSets>0){
            var slot=minValue(e.emomSets,idiv(e.elapsed(now),e.every*1000)+1);
            var explicit=false;
            for(var i=0;i<n;i+=1){var token=rows[i]["slot"];if(token!=null&&token.length()>0){explicit=true;}}
            if(explicit){for(var k=0;k<n;k+=1){if(slotMatches(rows[k]["slot"],slot)){out.add(k);}}}
            else{out.add((slot-1)%n);}
        }else if((e.mode==2||e.mode==3)&&e.work>0&&e.slots>0){
            out.add(minValue(e.slots-1,idiv(e.elapsed(now),(e.work+e.rest)*1000))%n);
        }else if(n==1){out.add(0);}
        return out;
    }
    function plannedIndex(part,e,now){
        var rows=plannedRows(part,e,now);return rows.size()==1?rows[0]:-1;
    }
    function planDose(item){
        return item["dose"]!=null?item["dose"]:"Sjå øvingsplan";
    }
    // Dense live workout rows: show both movements rather than a generic part title.
    function liveMovement(row,roundIndex){
        var reps=row["reps"];
        var sequence=row["roundReps"];
        var dose=reps!=null?reps.toString()+" × ":"";
        if(sequence!=null&&sequence.size()>0){
            if(roundIndex>=0){dose=sequence[minValue(roundIndex,sequence.size()-1)].toString()+" × ";}
            else{dose="";for(var i=0;i<sequence.size();i+=1){dose+=(i==0?"":"-")+sequence[i].toString();}dose+=" × ";}
        }
        return dose+row["name"];
    }
    function mainClock(dc,y,value,color){fittedClock(dc,y,value,color,80);}
    // PIXELWERK: select native glyphs against the available measured box.
    // The solo instrument layout has room for the full HOT number font.
    function fittedClock(dc,y,value,color,maxHeight){
        // A clock must never abbreviate the digits. Fit the complete number.
        var fonts=[G.FONT_NUMBER_HOT,G.FONT_NUMBER_MEDIUM,G.FONT_NUMBER_MILD,G.FONT_LARGE,G.FONT_MEDIUM,G.FONT_SMALL,G.FONT_TINY,G.FONT_XTINY];
        for(var i=0;i<fonts.size();i+=1){
            var font=fonts[i];
            if(dc.getFontHeight(font)<=maxHeight&&dc.getTextWidthInPixels(value,font)<=safeWidth(dc,130,y,font)){
                dc.setColor(color,G.COLOR_TRANSPARENT);
                dc.drawText(130,y,font,value,G.TEXT_JUSTIFY_CENTER|G.TEXT_JUSTIFY_VCENTER);
                return;
            }
        }
        label(dc,y,"--",color);
    }
    function pauseButton(dc,x,y,w,h,value,focused,danger){
        if(hgSimpleProfile()){fullTarget(dc,[x,y,w,h],value,focused,danger);return;}
        if(hgMeasuredStrengthProfile()&&!hgSimpleProfile()){
            // Fenix: full visible row, high-contrast text and non-colour focus marker.
            var ink=danger?red:accent;var cy=y+h/2;
            dc.setColor(focused?ink:G.COLOR_WHITE,G.COLOR_TRANSPARENT);
            if(focused){dc.fillRoundedRectangle(x,y,w,h,14);}
            else{dc.drawRoundedRectangle(x,y,w,h,14);}
            boundedText(dc,x+w/2+3,cy,G.FONT_SMALL,value,focused?G.COLOR_BLACK:G.COLOR_WHITE,w-32,h-4);
            if(focused){dc.setColor(G.COLOR_BLACK,G.COLOR_TRANSPARENT);dc.setPenWidth(3);dc.drawLine(x+9,cy-5,x+15,cy);dc.drawLine(x+15,cy,x+9,cy+5);dc.setPenWidth(1);}
            return;
        }
        var col=danger?red:accent;
        // Native list rhythm: one selected capsule, unselected actions on black.
        if(focused){dc.setColor(col,G.COLOR_TRANSPARENT);dc.fillRoundedRectangle(x,y,w,h,18);}
        boundedText(dc,x+w/2,y+h/2,G.FONT_SMALL,value,focused?G.COLOR_BLACK:danger?red:G.COLOR_WHITE,w-14,h-6);
    }
    // UHRWERK UI 2: shared component geometry, focus, semantic colors.
    // Reusable vector glyphs: no bitmaps, no extra palette or font dependency.
    function homeGlyph(dc,id,x,y,color){
        dc.setColor(color,G.COLOR_TRANSPARENT);dc.setPenWidth(1);
        if(id==1){
            dc.drawRoundedRectangle(x-5,y-6,10,12,2);dc.drawLine(x-3,y-2,x+3,y-2);dc.drawLine(x-3,y+2,x+3,y+2);
        }else if(id==2){
            dc.drawCircle(x,y,6);dc.drawLine(x,y,x,y-4);dc.drawLine(x,y,x+3,y+2);
        }else if(id==3){
            dc.drawLine(x-5,y+5,x-5,y-4);dc.drawLine(x-5,y+5,x+6,y+5);dc.drawLine(x-3,y+1,x,y-2);dc.drawLine(x,y-2,x+3,y);dc.drawLine(x+3,y,x+6,y-5);
        }else{
            dc.drawCircle(x,y,5);dc.drawCircle(x,y,2);dc.drawLine(x-7,y,x-5,y);dc.drawLine(x+5,y,x+7,y);dc.drawLine(x,y-7,x,y-5);dc.drawLine(x,y+5,x,y+7);
        }
    }
    function homeTile(dc,id,value,active){
        var r=hgHomeRect(id);var x=r[0];var y=r[1];var w=r[2];var h=r[3];
        // The entire existing tile remains the touch target; no tiny icon column.
        if(hgSimpleProfile()){fullTarget(dc,r,value,active,false);return;}
        if(hgMeasuredStrengthProfile()){
            dc.setColor(active?accent:G.COLOR_WHITE,G.COLOR_TRANSPARENT);
            if(active){dc.fillRoundedRectangle(x,y,w,h,16);}else{dc.drawRoundedRectangle(x,y,w,h,16);}
            boundedText(dc,x+w/2,y+h/2,G.FONT_MEDIUM,value,active?G.COLOR_BLACK:G.COLOR_WHITE,w-12,h-6);return;
        }
        if(active){dc.setColor(accent,G.COLOR_TRANSPARENT);dc.fillRoundedRectangle(x,y,w,h,16);}
        boundedText(dc,x+w/2,y+h/2,G.FONT_SMALL,value,active?G.COLOR_BLACK:G.COLOR_WHITE,w-8,h-5);
    }
    // The phone icon reports device Bluetooth, not an authenticated GG viewer.
    // Green requires both the device's phone flag and recent GG authentication.
    function homeConnection(dc,v){
        var phone=v.bridge.phoneConnected();var verified=v.bridge.authFresh();
        var col=phone?(verified?green:accent):dim;
        dc.setColor(col,G.COLOR_TRANSPARENT);dc.setPenWidth(3);
        dc.drawRoundedRectangle(76,22,24,36,5);
        dc.drawLine(83,26,93,26);dc.fillCircle(88,53,2);
        if(!phone){dc.drawLine(72,59,104,21);}
        dc.setPenWidth(1);
        boundedText(dc,148,35,G.FONT_SMALL,phone?"Mobil på":"Mobil av",G.COLOR_WHITE,94,21);
        boundedText(dc,148,54,G.FONT_XTINY,v.bridge.authDenied?"GG avvist":verified&&phone?"GG klar":"GG ukjend",v.bridge.authDenied?red:verified&&phone?green:G.COLOR_WHITE,110,21);
    }
    function homeDashboard(dc,v){
        // Same information hierarchy on both devices, scaled by the actual canvas.
        homeConnection(dc,v);
        boundedText(dc,130,77,G.FONT_XTINY,v.homeSubtitle(),accent,190,19);
        var r=hgHomeRect(0);var selected=v.homeChoice==0;
        dc.setColor(selected?accent:track,G.COLOR_TRANSPARENT);dc.drawRoundedRectangle(r[0],r[1],r[2],r[3],14);
        if(selected){dc.drawRoundedRectangle(r[0]+2,r[1]+2,r[2]-4,r[3]-4,12);}
        boundedText(dc,130,116,G.FONT_MEDIUM,v.homeTitle(),G.COLOR_WHITE,166,31);
        boundedText(dc,130,145,G.FONT_TINY,"Opne økt",G.COLOR_WHITE,144,20);
        homeTile(dc,1,"Økter og logg",v.homeChoice==1);
        var waiting=v.journal.pendingCount();
        label(dc,226,waiting>0?"Til synk: "+waiting.toString():"",waiting>0?accent:dim);
    }
    // Shared label for physical LAP and the equivalent touch action.
    // This describes the action; it does not register a set or alter the timer.
    function liveLapAction(v,e,now){
        if(v.program.active){
            var part=v.program.part();
            if(!part["warm"]){
                if(e.mode==6){
                    if(part["items"].size()==1&&part["items"][0]["sets"]!=null){
                        if(v.program.remainingSets()==0){return hgMeasuredStrengthProfile()?"Fullfør":"Alle sett";}
                        return v.setStartEpoch==null?"Start sett":"Sett ferdig";
                    }
                    if(v.program.quickEligible()){return "Sett ferdig";}
                    return "Sett";
                }
                if(e.mode==1||e.mode==2||e.mode==3){
                    if(part["format"]!=null&&(part["format"].equals("Row Intervals")||part["format"].equals("Stasjonssirkel"))&&v.metricOnlySlot(now)){return "Mellomtid";}
                    if(e.mode==1){var state=v.emomQuickState(now);if(state==1){return "Kvile";}if(state==2){return "Registrert";}}
                    return (e.mode==1?v.scheduledEmomQuickIndex(now)>=0:v.program.quickEligible())?"Sett ferdig":"Registrer sett";
                }
                if(e.mode==0){return "Runde ferdig";}
                if(e.mode==4&&part["sharedBuyIn"]==true){return "Buy-in ferdig";}
                if(e.mode==4&&part["roundGoal"]!=null){if(hgSequentialRound(part)&&v.roundMovement<part["items"].size()-1){return "Neste øving";}return "Runde ferdig";}
            }
        }else if(e.mode==6){
            return v.strength.repeatEligible()?"Same sett":"Sett";
        }
        return "Runde";
    }
    // Native-first measured strength: distinguish work, rest and ready.
    // Keep the activity timer untouched; only the displayed phase clock changes.
    function measuredStrengthPhase(v,e,now){
        if(!hgMeasuredStrengthProfile()||e.state!=1||e.prep||e.mode!=6||!v.program.active){return null;}
        var part=v.program.part();
        if(part["warm"]||part["items"].size()!=1||part["items"][0]["sets"]==null){return null;}
        if(v.setStartEpoch!=null&&v.setStartTick!=null){return ["Arbeid",maxValue(0,idiv(tickDelta(now,v.setStartTick),1000))];}
        if(v.program.remainingSets()==0){return ["Alle sett",idiv(e.elapsed(now),1000)];}
        if(e.lapCount()>0){return ["Kvile",maxValue(0,idiv(e.elapsed(now),1000)-e.laps[e.lapCount()-1])];}
        return ["Klar til sett",0];
    }
    // Reps are the primary instrument for explicit rep-driven work.
    // Time remains visible, and the prescribed count is never implied to be sensor-counted.
    function repInstrument(dc,v,e,now,phase){
        if(!hgMeasuredStrengthProfile()||e.state!=1||e.prep||!v.program.active){return false;}
        var p=v.program.part();var row=null;var count=null;var time=null;var status=null;var next=null;var col=accent;
        if(e.mode==4&&hgSequentialRound(p)){
            var round=e.lapCount();var idx=maxValue(0,minValue(p["items"].size()-1,v.roundMovement));
            row=p["items"][idx];count=hgRoundReps(row,round);
            var ni=(idx+1)%p["items"].size();var nr=round+(ni==0?1:0);
            if(nr<p["roundGoal"]){var niRow=p["items"][ni];next="Neste: "+liveMovement(niRow,nr);}
            else{next="Siste øving";}
            time=v.mmss(idiv(e.elapsed(now),1000));status="Runde "+(round+1).toString()+"/"+p["roundGoal"].toString()+" · "+(idx+1).toString()+"/"+p["items"].size().toString();
        }else if(phase!=null&&v.program.repsKnown){
            row=v.program.currentItem();count=v.program.reps;time=v.mmss(phase[1]);
            status=v.program.progressText()+" · "+phase[0];col=phase[0].equals("Kvile")?blue:accent;
            next=v.program.kgQuarter>=0?v.program.kgText():null;
        }else{return false;}
        if(count==null||count<=0){return false;}
        timerHeader(dc,v,p["format"]);
        meta(dc,49,status,col);
        boundedText(dc,130,73,G.FONT_MEDIUM,time,G.COLOR_WHITE,190,27);
        fittedClock(dc,112,count.toString(),accent,50);
        label(dc,hgSimpleProfile()?142:140,"REPS",accent);
        boundedText(dc,130,hgSimpleProfile()?160:159,G.FONT_SMALL,row["name"],G.COLOR_WHITE,220,20);
        if(!v.storageOk){label(dc,178,"Lagringsfeil",red);}
        else if(next!=null){boundedText(dc,130,178,G.FONT_XTINY,next,G.COLOR_WHITE,214,15);}
        var action=liveLapAction(v,e,now);
        if(v.touchTraining){liveButton(dc,0,action,true);liveButton(dc,1,"Pause",false);}
        else{boundedText(dc,130,199,G.FONT_SMALL,"LAP · "+action,accent,208,24);label(dc,217,"START · Pause",dim);}
        livePager(dc,v);return true;
    }
    function livePager(dc,v){var i=v.dataPageIndex();if(i>=0){pager(dc,239,i,v.dataPages().size());}}
    function settingRow(dc,row,name,value,active){
        var r=hgSettingRect(row);var y=r[1]+r[3]/2;
        if(active){dc.setColor(accent,G.COLOR_TRANSPARENT);dc.fillRoundedRectangle(r[0],r[1],r[2],r[3],12);}
        else{dc.setColor(track,G.COLOR_TRANSPARENT);dc.drawRoundedRectangle(r[0],r[1],r[2],r[3],12);}
        var col=active?G.COLOR_BLACK:G.COLOR_WHITE;
        if(value==null){boundedText(dc,130,y,G.FONT_TINY,name,col,r[2]-12,28);}
        else{
            boundedText(dc,130,y-10,G.FONT_XTINY,name,col,r[2]-12,19);
            boundedText(dc,130,y+10,G.FONT_XTINY,value,active?G.COLOR_BLACK:dim,r[2]-12,19);
        }
    }
    function historyIdentity(dc,date,name){
        label(dc,92,date,dim);
        boundedText(dc,130,113,G.FONT_MEDIUM,name,G.COLOR_WHITE,218,25);
    }
    function reviewSummary(v,e){
        if(!v.program.active){
            return e.mode==6?v.strength.rows.size().toString()+" logga sett":e.lapCount().toString()+" rundar";
        }
        var sets=v.program.totalSets();
        var results=v.program.results;var parts=v.program.plan["parts"];
        var work=0;var onlyMode=-1;var onlyResult=null;var amrapCount=0;var amrapResult=null;
        for(var i=0;i<results.size()&&i<parts.size();i+=1){
            var p=parts[i];var r=results[i];
            if(!p["warm"]&&r["id"]!=null&&r["id"].equals(p["id"])){
                work+=1;onlyMode=p["mode"];onlyResult=r;
                if(p["mode"]==0){amrapCount+=1;amrapResult=r;}
            }
        }
        if(work==1&&onlyMode==0&&onlyResult["rounds"]!=null){
            var extra=onlyResult["extra"];
            return onlyResult["rounds"].toString()+" rundar"+(extra!=null&&extra>0?" + "+extra.toString()+" reps":"");
        }
        if(work==1&&onlyMode==4){
            var capped=onlyResult["status"]!=null&&onlyResult["status"].equals("time_cap");
            var rounds=onlyResult["rounds"];if(rounds!=null&&rounds>0){return rounds.toString()+" rundar"+(capped?" · tidsgrense":"");}
            return capped?"Tidsgrense nådd":"For Time · resultat";
        }
        if(work==1&&onlyMode==6){return sets>0?sets.toString()+" logga sett":"Setta ikkje logga";}
        if(work==1&&onlyMode==3&&sets==0){return "Tid logga · inga sett";}
        if(work>1&&amrapCount==1&&amrapResult["rounds"]!=null){
            var extra=amrapResult["extra"];
            return "AMRAP "+amrapResult["rounds"].toString()+(extra!=null&&extra>0?" + "+extra.toString():"")+" · "+work.toString()+" delar";
        }
        if(work>0){return work.toString()+(work==1?" del":" delar")+" logga"+(sets>0?" · "+sets.toString()+" sett":"");}
        return sets>0?sets.toString()+" logga sett":"Resultat";
    }
    // Shared preview hierarchy on Fenix and Venu. No extra pixels used for extra density.
    // Exact recognised movement names only. Unknown movements stay text-only.
    function exerciseGlyphKind(name){
        if(name.equals("Benkpress")||name.equals("Bench press")||name.equals("Bench Press")){return 1;}
        if(name.equals("Air squat")||name.equals("Air Squat")||name.equals("Knebøy")||name.equals("Squat")){return 2;}
        if(name.equals("Roing")||name.equals("Row")||name.equals("Rowing")){return 3;}
        if(name.equals("Burpees")||name.equals("Burpee")){return 4;}
        if(name.equals("Markløft")||name.equals("Deadlift")){return 5;}
        return 0;
    }
    function exerciseGlyph(dc,kind,x,y){
        // Original line icons: schematic recognition aids, not technique instruction.
        dc.setColor(G.COLOR_WHITE,G.COLOR_TRANSPARENT);dc.setPenWidth(3);
        if(kind==1){
            dc.drawLine(x-17,y+9,x+13,y+9);dc.drawLine(x-12,y+9,x-12,y+15);
            dc.drawCircle(x-11,y+2,4);dc.drawLine(x-6,y+4,x+10,y+4);dc.drawLine(x+10,y+4,x+16,y+12);
            dc.drawLine(x-1,y+4,x-1,y-11);dc.drawLine(x-12,y-11,x+10,y-11);
            dc.drawLine(x-12,y-16,x-12,y-6);dc.drawLine(x+10,y-16,x+10,y-6);
        }else if(kind==2){
            dc.drawCircle(x-5,y-12,4);dc.drawLine(x-5,y-6,x-12,y+5);
            dc.drawLine(x-12,y+5,x+4,y+6);dc.drawLine(x+4,y+6,x+1,y+15);
            dc.drawLine(x-2,y-3,x+13,y-5);dc.drawLine(x-3,y+15,x+9,y+15);
        }else if(kind==3){
            dc.drawCircle(x-7,y-12,4);dc.drawLine(x-8,y-6,x-12,y+6);
            dc.drawLine(x-12,y+6,x+1,y-1);dc.drawLine(x+1,y-1,x+17,y+9);
            dc.drawLine(x-6,y-4,x+13,y+1);dc.drawLine(x-18,y+13,x+19,y+13);
        }else if(kind==4){
            dc.drawCircle(x-13,y-1,4);dc.drawLine(x-7,y+1,x+7,y+5);
            dc.drawLine(x-5,y+2,x-9,y+12);dc.drawLine(x+7,y+5,x+17,y+11);
            dc.drawLine(x-17,y+15,x+19,y+15);
        }else if(kind==5){
            dc.drawCircle(x-5,y-12,4);dc.drawLine(x-5,y-6,x-10,y+3);
            dc.drawLine(x-10,y+3,x+2,y+7);dc.drawLine(x+2,y+7,x+1,y+15);
            dc.drawLine(x-5,y-4,x+10,y+9);dc.drawLine(x+5,y+9,x+17,y+9);
            dc.drawLine(x+6,y+4,x+6,y+14);dc.drawLine(x+16,y+4,x+16,y+14);
        }
        dc.setPenWidth(1);
    }
    function workoutPreview(dc,v){
        var p=v.program.plan;var parts=p["parts"];var group=v.previewGroup;
        if(group>=0){
            var first=group*3;var last=minValue(parts.size(),first+3);
            heading(dc,29,"ØKT · "+parts.size().toString()+" delar",accent);
            titlePair(dc,72,p["title"],G.COLOR_WHITE);
            for(var i=first;i<last;i+=1){
                var part=parts[i];var partLabel=(i+1).toString()+" · "+(part["warm"]?"Oppvarming":part["format"]);
                boundedText(dc,130,113+(i-first)*28,G.FONT_SMALL,partLabel,G.COLOR_WHITE,210,28);
            }
            var nativeHint=v.bridge.nativeWorkoutHint(p);
            if(nativeHint!=null){boundedText(dc,130,179,G.FONT_SMALL,nativeHint,G.COLOR_WHITE,180,22);}
            else if(last<parts.size()){label(dc,183,"Fleire delar · bla ned",dim);}
        }else{
            var b=v.program.part();var items=b["items"];var it=items[v.itemIndex];
            heading(dc,29,(v.program.partIndex+1).toString()+"/"+parts.size().toString()+" · "+(b["warm"]?"Oppvarming":b["format"]),accent);
            label(dc,52,"Øving "+(v.itemIndex+1).toString()+"/"+items.size().toString(),dim);
            titlePair(dc,96,it["name"],G.COLOR_WHITE);
            boundedText(dc,130,145,G.FONT_MEDIUM,v.program.detailLine(v.itemIndex,v.dosePage),accent,216,36);
            var glyph=exerciseGlyphKind(it["name"]);
            if(v.program.detailPages(v.itemIndex)>1){pager(dc,171,v.dosePage,v.program.detailPages(v.itemIndex));}
            else if(b["seconds"]!=null&&b["seconds"]>0){label(dc,172,"Del · "+v.mmss(b["seconds"]),dim);}
            else if(glyph>0){exerciseGlyph(dc,glyph,130,171);}
        }
        fullTarget(dc,hgPreviewRect(),v.bridge.busy?"Vent litt":"Start økt",!v.bridge.busy,false);
        label(dc,239,hgSimpleProfile()?"Sveip for å bla":"UP/DOWN · Bla",G.COLOR_WHITE);
    }
    function render(dc,v,now) {
        dc.setColor(G.COLOR_BLACK,G.COLOR_BLACK);dc.clear();
        var e=v.engine;var screen=v.screen;
        var theme=v.bridge.designValue("accent","orange");
        dim=v.bridge.designValue("highContrast",false)?0xFFFFFF:hgMeasuredStrengthProfile()&&!hgSimpleProfile()?0xDDDDDD:0xAAAAAA;
        accent=hgAccent(theme);
        var title=e.mode==6?"STYRKE":v.names[e.mode];
        if(v.commandOpen&&v.commandValid()){
            var commands=v.commandOptions();var first=v.commandWindow();
            heading(dc,27,"Snarvegar",G.COLOR_WHITE);
            pager(dc,45,v.commandChoice,commands.size());
            for(var j=0;j<3&&first+j<commands.size();j+=1){
                focusRow(dc,79+j*48,compactCommand(commands[first+j]),first+j==v.commandChoice);
            }
            label(dc,215,e.state==1?"Timer · "+v.mmss(e.displaySeconds(now)):e.state==2?"Timer på pause":"UP/DOWN · START",dim);
            label(dc,236,"BACK · Lukk",dim);
            return;
        }
        if(screen==22){
            homeDashboard(dc,v);
        }else if(screen==23){
            heading(dc,43,v.discardError?"Forkasting feila":"Forkast økta?",red);
            label(dc,76,"Ikkje lagra økt",dim);
            label(dc,99,"Ingen ny GG-logg",dim);
            button(dc,48,125,164,38,v.discarding?"Prøv igjen":"Forkast",v.discardChoice==1||v.discarding);
            button(dc,48,171,164,36,"Tilbake",v.discardChoice==0&&!v.discarding);
        }else if(screen==0) {
            heading(dc,30,"Fri trening",G.COLOR_WHITE);
            var n=v.names.size();
            button(dc,48,49,164,36,v.names[(e.mode+n-1)%n],false);
            if(e.mode==v.prefs.favorite){label(dc,101,"Favoritt",dim);}else{pager(dc,101,e.mode,n);}
            boundedText(dc,130,133,G.FONT_LARGE,title,accent,176,40);
            dc.setColor(accent,G.COLOR_TRANSPARENT);dc.fillCircle(38,133,3);dc.fillCircle(222,133,3);
            button(dc,48,160,164,36,v.names[(e.mode+1)%n],false);
            // The footer is a separate action; favorite state stays in the upper pager slot.
            button(dc,65,202,130,33,"Tilbake",false);
        } else if(screen==1) {
            label(dc,25,title,accent);
            button(dc,70,36,120,29,"Tilbake",false);
            var value=e.minutes;var unit="MINUTT";var count=1;
            if(e.mode==1) {count=2;if(v.field==0){value=e.emomSets;unit="INTERVALL";}else{value=e.every;unit="SEK / INTERVALL";}}
            if(e.mode==2||e.mode==3) {count=3;if(v.field==0){value=e.work;unit="ARBEID · SEK";}else if(v.field==1){value=e.rest;unit="KVILE · SEK";}else{value=e.slots;unit="TAL INTERVALL";}}
            label(dc,84,unit,dim);
            button(dc,20,102,56,56,"-",false);
            button(dc,184,102,56,56,"+",false);
            fittedClock(dc,130,value.toString(),G.COLOR_WHITE,58);
            pager(dc,165,v.field,count);
            button(dc,45,180,170,36,v.field==count-1?"Klar":"Vidare",true);
            foot(dc,234,"MENU · Hurtigval");
        } else if(screen==2) {
            var elapsed=e.elapsed(now);var limit=e.limit();
            var strengthPhase=measuredStrengthPhase(v,e,now);
            if(repInstrument(dc,v,e,now,strengthPhase)){return;}
            var rest=phaseRest(e,now)||(strengthPhase!=null&&strengthPhase[0].equals("Kvile"));
            var color=e.state==2?dim:rest?blue:accent;
            // Ring represents the currently displayed countdown, not a different total.
            var progress=phaseFraction(e,now);
            // A countdown ring is meaningful only with a known duration.
            if(e.prep){ring(dc,progress,color);}
            else if(strengthPhase==null&&limit>0&&!v.prefs.eco&&v.bridge.designValue("ring",true)){ring(dc,progress,color);}
            timerHeader(dc,v,v.program.active?v.program.part()["format"]:title);
            var phase=strengthPhase!=null?strengthPhase[0]:e.prep?"Gjer deg klar":e.state==0?"Klar":e.state==2?"Pause":rest?"Kvile":"Arbeid";
            var context=v.program.active?"Del "+(v.program.partIndex+1).toString()+"/"+v.program.plan["parts"].size().toString():"";
            if(e.mode==6&&e.state==1){context=v.program.active?v.program.progressText():"Sett "+e.lapCount().toString();}
            if(e.mode==0&&e.state==1){context=e.lapCount().toString()+" rundar";}
            if(v.program.active&&e.mode==4&&v.program.part()["roundGoal"]!=null&&v.program.part()["roundGoal"]>0){context=v.program.part()["sharedBuyIn"]==true?"BUY-IN": "Runde "+minValue(e.lapCount()+1,v.program.part()["roundGoal"]).toString()+"/"+v.program.part()["roundGoal"].toString();}
            if(e.mode==1){context="Intervall "+minValue(e.emomSets,idiv(elapsed,e.every*1000)+1).toString()+"/"+e.emomSets.toString();}
            if(e.mode==2||e.mode==3){context="Intervall "+minValue(e.slots,idiv(elapsed,(e.work+e.rest)*1000)+1).toString()+"/"+e.slots.toString();}
            var stateLabel=e.mode==4&&!e.prep&&e.state==1?"Medgått":phase;
            if(e.mode==5&&!e.prep&&e.state==1){stateLabel="Medgått";}
            if(!v.program.active&&e.state==1&&!e.prep&&e.mode==4){context=e.lapCount().toString()+" rundar";}
            if(context.length()>0){stateLabel=context+" · "+stateLabel;}
            meta(dc,49,!v.storageOk?"Lagringsfeil":stateLabel,!v.storageOk?red:color);
            var time=strengthPhase!=null?v.mmss(strengthPhase[1]):e.prep?e.displaySeconds(now).toString():v.mmss(e.mode==4?idiv(elapsed,1000):e.displaySeconds(now));
            var solo=e.mode==5&&!v.program.active&&e.state==1&&!e.prep;
            var exerciseY=e.state==1?147:144;var doseY=e.state==1?(v.touchTraining?174:178):164;
            // When no movement details are needed, give the clock the entire centre.
            var roomy=e.state==1&&!e.prep&&!v.program.active&&e.mode!=6;
            if(v.bridge.designValue("largeTimer",true)){
                if(solo){fittedClock(dc,130,time,G.COLOR_WHITE,112);}
                else if(roomy){fittedClock(dc,119,time,G.COLOR_WHITE,108);}
                else if(e.state==1&&!e.prep){fittedClock(dc,96,time,G.COLOR_WHITE,72);}
                else{fittedClock(dc,100,time,G.COLOR_WHITE,66);}
            }else{fittedClock(dc,solo?130:101,time,G.COLOR_WHITE,58);}
            var sub=solo||e.mode==0&&e.state==1?"":e.lapCount().toString()+" rundar";
            if(e.mode==6) {sub=e.state==1?"":"SETT "+e.lapCount().toString();}
            if(e.mode==1||e.mode==2||e.mode==3) {sub="";}
            if((e.state==1||e.state==0)&&!e.prep&&v.program.active&&e.mode!=6){
                var part=v.program.part();var scheduledRows=plannedRows(part,e,now);var idx=scheduledRows.size()==1?scheduledRows[0]:-1;var rows=part["items"];
                if(idx>=0){
                    var row=rows[idx];var name=row["name"];
                    if(rest){var slot=minValue(e.slots-1,idiv(elapsed,(e.work+e.rest)*1000));if(slot+1<e.slots&&v.bridge.designValue("showNext",true)){name="Neste: "+rows[(slot+1)%rows.size()]["name"];}else{name=slot+1<e.slots?"Kvile":"Siste kvile";}}
                    trainingTitle(dc,exerciseY,name,G.COLOR_WHITE);
                    if(!rest){trainingDose(dc,doseY,planDose(row),accent);}
                }else{
                    if(e.mode==1&&scheduledRows.size()>1){
                        boundedText(dc,130,exerciseY,G.FONT_SMALL,liveMovement(rows[scheduledRows[0]],-1),G.COLOR_WHITE,218,18);
                        trainingDose(dc,doseY,liveMovement(rows[scheduledRows[1]],-1)+(scheduledRows.size()>2?" +"+(scheduledRows.size()-2).toString():""),accent);
                    }else if(e.mode==0&&rows.size()>=2){
                        // A round is a sequence, not a measured current movement.
                        boundedText(dc,130,exerciseY,G.FONT_XTINY,liveMovement(rows[0],-1),G.COLOR_WHITE,218,19);
                        trainingDose(dc,doseY,liveMovement(rows[1],-1)+(rows.size()>2?" +"+(rows.size()-2).toString():""),accent);
                    }else if(e.mode==4&&rows.size()==2){
                        var r=part["roundGoal"]!=null&&part["roundGoal"]>0?e.lapCount():-1;
                        boundedText(dc,130,exerciseY,G.FONT_SMALL,liveMovement(rows[0],r),G.COLOR_WHITE,218,18);
                        trainingDose(dc,doseY,liveMovement(rows[1],r),accent);
                    }else{
                        boundedText(dc,130,exerciseY,G.FONT_SMALL,part["title"],G.COLOR_WHITE,214,20);
                        if(e.mode==1){label(dc,doseY,"Ingen øving planlagd",accent);}
                        else{label(dc,doseY,rows.size().toString()+" øvingar · sjå øvingsside",accent);}
                    }
                }
            }else if((e.state==1||e.state==0)&&!e.prep&&v.program.active&&!v.program.part()["warm"]&&e.mode==6){
                var st=v.program;var item=st.currentItem();var nm=item["name"];
                trainingTitle(dc,exerciseY,nm,G.COLOR_WHITE);
                var dose=st.repsKnown?st.reps.toString()+" reps":item["durationSeconds"]!=null?item["durationSeconds"].toString()+" s":item["distanceMeters"]!=null?item["distanceMeters"].toString()+" m":item["calories"]!=null?item["calories"].toString()+" cal":"Reps ikkje fastsett";
                trainingDose(dc,doseY,dose+(st.kgQuarter>=0?" · "+st.kgText():""),accent);
            }else if(!e.prep&&e.state==1&&e.mode==6&&!v.program.active&&v.strength.repeatEligible()){
                boundedText(dc,130,exerciseY,G.FONT_SMALL,v.strength.exercises[v.strength.exercise],G.COLOR_WHITE,214,20);
                label(dc,doseY,v.strength.reps.toString()+" reps · "+v.strength.kgText(v.strength.load),accent);
            }else if(!e.prep){
                // Interval number already has its own context slot above the timer.
                if(!roomy&&(sub.length()>0||e.state==0&&v.program.active)){
                    boundedText(dc,130,roomy?178:exerciseY,G.FONT_SMALL,e.state==0&&v.program.active?v.program.part()["title"]:sub,color,218,23);
                }
            }
            if(!e.prep&&e.state!=0){
                var hr=""; // Heart rate has its own header slot, independent of contextual detail.
                var workDetail=v.program.active&&!v.program.part()["warm"]&&e.mode==6&&e.state==1?v.program.progressText():"";
                if(e.mode==4&&limit>0){workDetail="Tid att "+v.mmss(maxValue(0,idiv(limit-elapsed+999,1000)));}
                else if(e.mode==6&&e.state==1&&e.lapCount()>0){workDetail="Sidan sett "+v.mmss(maxValue(0,idiv(elapsed,1000)-e.laps[e.lapCount()-1]));}
                else if(v.program.active&&e.mode==0){workDetail=e.lapCount().toString()+" rundar";}
                else if(v.program.active&&(e.mode==2||e.mode==3)&&e.slots>0&&!rest){
                    var scheduled=minValue(e.slots-1,idiv(elapsed,(e.work+e.rest)*1000));var list=v.program.part()["items"];
                    if(scheduled+1<e.slots&&v.bridge.designValue("showNext",true)){workDetail="Neste: "+list[(scheduled+1)%list.size()]["name"];}
                }
                if(e.state==1&&e.mode==6&&v.program.active&&!v.program.part()["warm"]&&v.storageOk){
                    var next=v.program.nextName();var remaining=v.program.remainingSets();
                    workDetail=v.bridge.designValue("showNext",true)&&next!=null&&remaining==1?"Neste: "+next:remaining!=null?remaining.toString()+" sett att":v.program.progressText();
                }else if(e.state==1&&e.mode==6&&!v.program.active&&v.strength.repeatEligible()&&v.storageOk){
                    workDetail="Sett "+(v.strength.rows.size()+1).toString();
                }
                // Ready/paused actions own the lower slots; never print over them.
                if(e.state==1&&!roomy&&!v.program.active&&e.mode!=0&&e.mode!=6&&!solo&&sub.length()==0&&dc.getFontHeight(G.FONT_XTINY)<=19){boundedText(dc,130,173,G.FONT_XTINY,!v.storageOk?"Lagringsfeil":v.program.active&&v.program.part()["warm"]?(hr.length()>0?"Oppvarming · "+hr:"Oppvarming"):workDetail,!v.storageOk?red:dim,200,14);}
            }
            if(e.prep) {if(v.touchTraining){liveButton(dc,4,"Avbryt",false);}else{label(dc,194,"START · Avbryt",dim);}}
            else if(e.state==0) {liveButton(dc,2,"Start",true);liveButton(dc,3,"Tilbake",false);}
            else if(e.state==2) {liveButton(dc,2,"Fortset",true);liveButton(dc,3,"Val",false);}
            else if(v.touchTraining) {
                var action=liveLapAction(v,e,now);
                var complete=action.equals("Alle sett")||action.equals("Kvile")||action.equals("Registrert");
                liveButton(dc,0,action,!complete);liveButton(dc,1,"Pause",complete);livePager(dc,v);
            }
            else {
                var repeat=e.mode==6&&!v.program.active&&v.strength.repeatEligible();
                var action=liveLapAction(v,e,now);
                boundedText(dc,130,199,G.FONT_SMALL,action.equals("Alle sett")?"Alle sett logga":"LAP · "+action,action.equals("Alle sett")?green:accent,208,24);
                label(dc,217,repeat?"MENU · Endre":"START · Pause",dim);livePager(dc,v);
            }
        } else if(screen==11) {
            var pw=v.pulswerk;var zone=pw.zone();
            var colors=[dim,blue,0x00AA55,green,accent,red,red];
            var color=zone<0?G.COLOR_WHITE:colors[zone];
            heading(dc,34,v.pulseZones?"Pulssoner":"Puls",accent);
            if(v.pulseZones){
                var total=pw.zoneTotal();
                label(dc,55,total.toString()+" målingar i soner",dim);
                for(var i=1;i<=5;i+=1){
                    var y=54+i*22;var share=total>0?pw.zoneSamples[i]/(total*1.0):0;
                    text(dc,69,y,G.FONT_XTINY,"S"+i.toString(),G.COLOR_WHITE);
                    dc.setColor(track,G.COLOR_TRANSPARENT);dc.setPenWidth(4);dc.drawLine(86,y,160,y);
                    if(share>0){dc.setColor(colors[i],G.COLOR_TRANSPARENT);dc.drawLine(86,y,86+share*74,y);}
                    dc.setPenWidth(1);text(dc,188,y,G.FONT_XTINY,total>0?(share*100).toNumber().toString()+"%":"--",G.COLOR_WHITE);
                }
                label(dc,184,total>0?"Kjende sonemålingar":"Ingen sonedata",dim);
                button(dc,65,195,130,34,"Timer",true);livePager(dc,v);return;
            }
            var ztext=zone<0?(pw.current==null?pw.signalLabel():"SONE UKJEND"):zone==0?"UNDER SONE 1":zone==6?"OVER SONE 5":"SONE "+zone.toString();
            if(e.state==2){ztext="Pause";}
            label(dc,55,ztext,color);
            pulseMark(dc,57,94,color);
            fittedClock(dc,91,pw.bpm(pw.current),color,54);
            label(dc,126,e.state==0?"BPM · Før start":"BPM",dim);
            // Last 60 active one-second observations; fixed 40–220 bpm scale, gaps are not interpolated.
            if(v.bridge.designValue("showGraph",true)){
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
            }else{label(dc,151,pw.current==null?"Ventar på puls":"Pulsgraf skjult",dim);}
            label(dc,182,pw.restChange==null?"SNITT "+pw.bpm(pw.average)+"   MAKS "+pw.bpm(pw.maximum):"KVILE "+pw.restChange.toString()+" BPM / "+pw.restSeconds.toString()+"s",dim);
            button(dc,65,193,130,36,"Timer",true);livePager(dc,v);
        } else if(screen==3) {
            heading(dc,33,e.mode==6?"Setttider":"Rundetider",accent);
            var n=e.lapCount();var last=maxValue(0,n-v.lapScroll);var first=maxValue(0,last-3);
            if(n==0) {text(dc,130,116,G.FONT_SMALL,e.mode==6?"Ingen sett":"Ingen rundar",dim);}
            for(var i=first;i<last;i+=1) {
                var prev=i==0?0:e.laps[i-1];
                var y=76+(i-first)*38;
                text(dc,68,y,G.FONT_SMALL,(i+1).toString(),accent);
                text(dc,152,y,G.FONT_MEDIUM,v.mmss(e.laps[i]-prev),G.COLOR_WHITE);
                rule(dc,y+17);
            }
            var delta=v.ghostDelta();
            label(dc,177,delta==null?n.toString()+" registrerte"+(v.correctionCount>0?" · "+v.correctionCount.toString()+" korr.":""):"GHOST "+(delta>0?"+":"")+delta.toString()+" sek",delta==null?dim:delta>0?accent:green);
            button(dc,65,193,130,36,"Timer",true);livePager(dc,v);
        } else if(screen==26){
            heading(dc,34,"Framdrift",accent);
            var elapsed=e.elapsed(now);var limit=e.limit();
            var count=e.mode==1?e.emomSets:e.mode==2||e.mode==3?e.slots:0;
            var completed=e.mode==1?minValue(count,idiv(elapsed,e.every*1000)):e.mode==2||e.mode==3?minValue(count,idiv(elapsed+e.rest*1000,(e.work+e.rest)*1000)):e.lapCount();
            if((e.mode==2||e.mode==3)&&!e.finalRest&&limit>0&&elapsed>=limit){completed=count;}
            fittedClock(dc,84,completed.toString()+(count>0?"/"+count.toString():""),G.COLOR_WHITE,48);
            label(dc,118,count>0?"TIDSINTERVALL":e.mode==6?"REGISTRERTE SETT":e.mode==5?"MELLOMTIDER":"REGISTRERTE RUNDAR",accent);
            if(count>0){progressBar(dc,132,completed/(count*1.0),accent);}
            meta(dc,151,"Medgått "+v.mmss(v.sessionWorkSeconds(now)),G.COLOR_WHITE);
            label(dc,176,e.mode==6&&e.lapCount()>0?"Sidan sett "+v.mmss(maxValue(0,idiv(elapsed,1000)-e.laps[e.lapCount()-1])):limit>0?"Del att "+v.mmss(maxValue(0,idiv(limit-elapsed+999,1000))):"Utan tidsgrense",dim);
            button(dc,65,193,130,36,"Timer",true);livePager(dc,v);
        } else if(screen==27){
            heading(dc,34,"Øktplan",accent);
            var p=v.program;var parts=p.plan["parts"];
            label(dc,58,"Del "+(p.partIndex+1).toString()+"/"+parts.size().toString(),dim);
            label(dc,83,"NO",accent);
            titlePair(dc,110,p.part()["title"],G.COLOR_WHITE);
            label(dc,151,p.lastPart()?"SISTE DEL":"NESTE",dim);
            if(!p.lastPart()){boundedText(dc,130,173,G.FONT_SMALL,parts[p.partIndex+1]["title"],G.COLOR_WHITE,190,24);}
            button(dc,65,193,130,36,"Timer",true);livePager(dc,v);
        } else if(screen==4) {
            heading(dc,48,v.program.active&&!v.program.lastPart()?"Avslutt del?":"Avslutt økta?",accent);
            text(dc,130,88,G.FONT_MEDIUM,v.mmss(e.elapsed(now)/1000),G.COLOR_WHITE);
            label(dc,109,"VIDARE TIL RESULTAT",dim);
            button(dc,48,125,164,38,v.program.active&&!v.program.lastPart()?"Avslutt del":"Avslutt økt",true);
            button(dc,48,171,164,36,"Tilbake",false);
        } else if(screen==5) {
            heading(dc,38,v.finishReason.equals("interrupted")?"Avbrote":v.storageOk&&!v.fit.needsSave()?"Bra jobba!":"Lagring ventar",v.storageOk&&!v.fit.needsSave()?green:accent);
            fittedClock(dc,85,v.mmss(v.program.active?v.program.totalSeconds():e.accumulated/1000),G.COLOR_WHITE,48);
            label(dc,122,v.program.active?v.program.results.size().toString()+" DELAR":e.lapCount().toString()+(e.mode==6?" SETT":" RUNDAR"),accent);
            label(dc,143,v.fit.status.equals("FIT LAGRA")?"Garmin-aktivitet lagra":v.fit.status,v.fit.status.equals("FIT LAGRA")?green:accent);
            label(dc,163,v.storageOk?"Lagra på klokka":"Lagringsfeil",v.storageOk?green:red);
            if(v.program.active){var gg=v.savedResultStatus();label(dc,182,gg,gg.equals("GG lagra")?green:G.COLOR_WHITE);}else if(v.recordNotice!=null){label(dc,182,"NY LOKAL BESTE",green);}else if(e.mode==6){label(dc,182,v.fit.detailsStatus,dim);}
            button(dc,56,193,148,36,v.fit.needsSave()||!v.storageOk?"Prøv igjen":"Ferdig",true);
        } else if(screen==6) {
            heading(dc,33,"Innstillingar",G.COLOR_WHITE);
            var names=["Touch","Signal","Energi","Klokka mi","Førebuing","Vektsteg","Mobilvising"];
            var first=v.prefWindow();
            for(var k=0;k<3;k+=1){var i=first+k;settingRow(dc,k,names[i],i==3?null:i==6?(v.bridge.dualEnabled()?"På":"Av"):v.prefs.value(i),v.prefRow==i);}
            if(!v.prefs.saved){label(dc,196,"Ikkje lagra",red);}else{pager(dc,198,v.prefRow,7);}
            button(dc,65,212,130,27,"Tilbake",false);
        }else if(screen==28){
            heading(dc,33,"Datasider",G.COLOR_WHITE);
            label(dc,50,"Timer alltid først",dim);
            var first=v.pageWindow();
            for(var k=0;k<3;k+=1){var i=first+k;var id=v.prefs.pageOrder[i];settingRow(dc,k,v.dataPageName(id),id>0?"Vis":"Skjult",v.pageChoice==i);}
            label(dc,198,v.prefs.saved?"Vel for vis/skjul":"Ikkje lagra",v.prefs.saved?dim:red);
            button(dc,65,219,130,23,v.prefs.touchRequired?"Meir":"Tilbake",false);
        }else if(screen==24){
            if(v.bridge.pairDisplay!=null){
                heading(dc,35,"Kople til GG",G.COLOR_WHITE);
                label(dc,58,"Mi side · Klokka mi",dim);
                var code=v.bridge.pairDisplay;
                if(code.length()==6){
                    boundedText(dc,130,104,G.FONT_LARGE,code.substring(0,3)+" "+code.substring(3,6),G.COLOR_WHITE,205,38);
                    label(dc,145,"Skriv koden i GG",dim);
                }else{
                boundedText(dc,130,84,G.FONT_LARGE,code.substring(0,4),G.COLOR_WHITE,168,38);
                boundedText(dc,130,121,G.FONT_LARGE,code.substring(4,8),G.COLOR_WHITE,205,38);
                boundedText(dc,130,158,G.FONT_LARGE,code.substring(8,12),G.COLOR_WHITE,168,38);
                }
                label(dc,181,v.bridge.status,dim);
                button(dc,65,193,130,36,"Sjekk",true);
                foot(dc,238,"BACK · Tilbake");return;
            }
            heading(dc,26,"Tilkopling",G.COLOR_WHITE);
            phoneMark(dc,56,53,v.bridge.phoneConnected());
            boundedText(dc,138,53,G.FONT_SMALL,v.bridge.phoneLabel(),v.bridge.phoneConnected()?green:dim,142,24);
            boundedText(dc,130,76,G.FONT_XTINY,v.bridge.authLabel(),v.bridge.authDenied?red:v.bridge.authFresh()?green:0xFFCC55,190,19);
            boundedText(dc,130,94,G.FONT_XTINY,v.bridge.operationLabel(),v.bridge.busy?accent:!v.bridge.authDenied?G.COLOR_WHITE:red,205,19);
            var waiting=v.journal.pendingCount();
            var opts=[v.bridge.token==null?"Kople til GG":"Sjekk kontakt","Hent økter",waiting>0?"Send resultat ("+waiting.toString()+")":"Send resultat","Tilbake"];
            for(var k=0;k<4;k+=1){var target=hgConnectionRect(k);button(dc,target[0],target[1],target[2],target[3],opts[k],v.connectionChoice==k);}
        } else if(screen==7) {
            heading(dc,32,"Sett "+(v.strength.rows.size()+1).toString(),accent);
            var st=v.strength;
            var values=[st.exercises[st.exercise],st.reps.toString()+" REPS",st.kgText(st.load)];
            for(var k=0;k<3;k+=1){
                var y=56+k*42;
                editorButtons(dc,k,false);
                fieldValue(dc,y+17,values[k],v.editField==k);
            }
            button(dc,50,190,160,35,"Lagre sett",true);
            foot(dc,234,v.editField==2?"START · Lagre":"START · Neste");
        } else if(screen==25){
            heading(dc,30,"Treningslogg",G.COLOR_WHITE);
            button(dc,70,52,120,31,"Nyare",false);
            var row=v.bridge.ggHistoryRow();
            if(row!=null){
                historyIdentity(dc,row["date"],row["title"]);
                var detail=row["seconds"]!=null?v.mmss(row["seconds"].toNumber()):row["kg"]!=null?row["kg"].toString()+" kg":row["rounds"]!=null?row["rounds"].toString()+" rundar":"Registrert økt";
                boundedText(dc,130,140,G.FONT_MEDIUM,detail,accent,208,27);
                label(dc,163,row["format"]+(row["reps"]!=null?" · "+row["reps"].toString()+" reps":""),dim);
            }else{
                titlePair(dc,115,v.bridge.ggHistoryStatus,G.COLOR_WHITE);
                label(dc,148,"MENU · Oppdater",dim);
            }
            button(dc,70,171,120,31,"Eldre",false);
            button(dc,65,207,130,30,"Klokkelogg",true);
            label(dc,239,row!=null&&!v.bridge.ggHistoryFailed()?(v.bridge.ggHistoryOffset+v.bridge.ggHistoryPos+1).toString()+" · GG-logg":v.bridge.ggHistoryStatus,dim);
        } else if(screen==8) {
            heading(dc,30,"Lokal historikk",G.COLOR_WHITE);
            var count=v.journal.count();var row=v.selectedHistory();
            if(v.archiveFault){label(dc,43,"LAGRINGSFEIL",red);}
            button(dc,70,52,120,31,"Nyare",false);
            if(row!=null){
                historyIdentity(dc,v.historyDate(row),row["mode"]);
                fittedClock(dc,140,v.mmss(row["seconds"]),G.COLOR_WHITE,27);
                var incomplete=row["reason"].equals("interrupted")||row["reason"].equals("incomplete");
                var synced=row["syncState"]!=null&&row["syncState"].equals("synced");
                label(dc,163,incomplete?"Avbrote":row["syncState"]!=null&&row["syncState"].equals("pending")?"Ikkje sendt":synced?"Lagra":row["fitStatus"],incomplete?accent:synced?green:dim);
            }else{text(dc,130,120,G.FONT_SMALL,"Ingen klokkeøkter enno",dim);}
            button(dc,70,171,120,31,"Eldre",false);
            button(dc,70,207,120,30,"Tilbake",false);
            label(dc,239,count.toString()+"/12 lokalt",count>=12&&!v.journal.canStart()?red:dim);
        } else if(screen==9) {
            var row=v.selectedHistory();
            heading(dc,31,"Øktdetalj",accent);
            button(dc,70,55,120,30,"Førre",false);
            if(row!=null){
                var items=row["sets"];var planned=hgHistoryProgramSets(row);
                if(planned.size()>0){
                    var pos=minValue(maxValue(0,v.detailPos),planned.size()-1);var s=planned[pos];
                    label(dc,98,(pos+1).toString()+"/"+planned.size().toString()+" sett",dim);
                    boundedText(dc,130,120,G.FONT_SMALL,s[0],G.COLOR_WHITE,210,22);
                    var load=s[2]==null?"Ukjend kg":s[2].format("%.2f")+" kg";
                    boundedText(dc,130,145,G.FONT_MEDIUM,s[1].toString()+" × "+load,accent,210,28);
                }else if(items.size()>0){
                    var set=items[v.detailPos];
                    label(dc,98,(v.detailPos+1).toString()+"/"+items.size().toString(),dim);
                    boundedText(dc,130,120,G.FONT_SMALL,v.strength.exercises[set[0]],G.COLOR_WHITE,210,22);
                    boundedText(dc,130,145,G.FONT_MEDIUM,set[1].toString()+" x "+v.strength.kgText(set[2]),accent,210,28);
                }else{
                    text(dc,130,115,G.FONT_MEDIUM,v.mmss(row["seconds"]),G.COLOR_WHITE);
                    label(dc,143,row["laps"].size().toString()+" RUNDAR",accent);
                }
            }
            button(dc,70,166,120,29,"Neste",false);
            var pending=row!=null&&row["syncState"]!=null&&row["syncState"].equals("pending");
            if(pending){boundedText(dc,130,214,G.FONT_XTINY,"Ventar på GG",accent,170,19);}
            else{button(dc,57,199,146,31,"Meir",false);foot(dc,239,"START · Tilbake");}
        } else if(screen==10) {
            heading(dc,48,"Slett lokal kopi?",red);
            label(dc,85,"GARMIN ER UENDRA",dim);
            label(dc,105,"KAN IKKJE ANGRA",dim);
            button(dc,48,125,164,38,"Slett",v.deleteChoice==1);
            button(dc,48,171,164,36,"Tilbake",v.deleteChoice==0);
        } else if(screen==12){
            heading(dc,30,v.bridge.showingFavorites?"Favorittar":"Økter",G.COLOR_WHITE);
            var p=v.bridge.planAt(v.programIndex);
            var prev=v.libraryLabel(v.programIndex-1);var next=v.libraryLabel(v.programIndex+1);
            if(prev.length()>0){arrow(dc,130,52,true,dim);label(dc,71,prev,dim);}
            if(!v.bridge.busy&&p!=null){
                dc.setColor(track,G.COLOR_TRANSPARENT);dc.drawRoundedRectangle(32,84,196,82,12);
            }
            if(v.bridge.busy){boundedText(dc,130,125,G.FONT_MEDIUM,"Hentar økter…",G.COLOR_WHITE,212,31);}
            else if(p!=null){
                var kind=p["kind"].equals("daily")?(v.bridge.cachedDay!=null&&v.bridge.cachedDay.equals(v.bridge.day())?"Dagens":"Eldre dags-WOD"):p["kind"].equals("assigned")?"Tildelt":p["kind"].equals("upcoming")?"Komande":"Bibliotek";
                label(dc,93,p["sent"]==true?"Sendt frå GG":p["scheduledDate"]!=null&&p["kind"].equals("upcoming")?kind+" · "+p["scheduledDate"]+(p["scheduledTime"]!=null?" "+p["scheduledTime"]:""):kind+" · "+v.bridge.cacheLabel()+(v.bridge.isFavorite(p)?" · Fav":""),accent);
                titlePair(dc,121,p["title"],G.COLOR_WHITE);
                var parts=p["parts"].size();
                boundedText(dc,130,153,G.FONT_XTINY,parts.toString()+(parts==1?" del":" delar")+" · "+p["parts"][0]["format"]+" · "+v.bridge.levelLabel(p["level"]),accent,180,19);
            }else{
                label(dc,94,v.bridge.count()==0?"Ingen lagra økt":"Bibliotek",dim);
                titlePair(dc,124,v.libraryLabel(v.programIndex),accent);
                label(dc,154,v.bridge.ggLabel(),dim);
            }
            if(next.length()>0){label(dc,181,next,dim);arrow(dc,130,196,false,dim);}
            if(!v.bridge.busy){
                button(dc,65,207,130,30,v.bridge.morePlans?"Neste side":"Oppdater",false);
            }
            var notice=v.bridge.libraryNotice();
            if(v.bridge.busy){label(dc,239,v.bridge.operationLabel(),accent);}
            else if(notice.length()>0){label(dc,239,notice,accent);}
            else if(v.bridge.unavailable>0){label(dc,239,v.bridge.unavailable.toString()+" ikkje støtta",accent);}
            else{label(dc,239,v.bridge.operationLabel(),dim);}
        } else if(screen==13||screen==16){
            if(screen==13&&hgMeasuredStrengthProfile()){workoutPreview(dc,v);return;}
            if(screen==13&&hgSimpleProfile()){
                heading(dc,35,"Trening",G.COLOR_WHITE);
                boundedText(dc,130,79,G.FONT_MEDIUM,v.program.plan["title"],G.COLOR_WHITE,206,38);
                var simpleNative=v.bridge.nativeWorkoutHint(v.program.plan);
                boundedText(dc,130,104,G.FONT_XTINY,simpleNative!=null?simpleNative:v.program.part()["format"],simpleNative!=null?G.COLOR_WHITE:dim,200,18);
                button(dc,42,120,176,45,v.bridge.busy?"Vent litt":"Start økt",!v.bridge.busy);
                button(dc,65,180,130,36,"Tilbake",false);
                return;
            }
            var b=v.program.part();var items=b["items"];var item=items[v.itemIndex];
            label(dc,30,(b["warm"]?"Oppvarming":"Del "+(v.program.partIndex+1).toString()+"/"+v.program.plan["parts"].size().toString())+" · "+b["format"],accent);
            var nativeNotice=screen==13?v.bridge.nativeWorkoutHint(v.program.plan):null;
            meta(dc,49,nativeNotice!=null?nativeNotice:v.bridge.levelLabel(v.program.plan["level"]),nativeNotice!=null?G.COLOR_WHITE:dim);
            arrow(dc,130,66,true,dim);
            label(dc,88,"Øving "+(v.itemIndex+1).toString()+"/"+items.size().toString(),dim);
            var activeItem=false;
            if(screen==16){
                if(b["mode"]==6&&!b["warm"]){activeItem=v.itemIndex==v.program.ex;}
                else{var schedule=plannedRows(b,e,now);for(var si=0;si<schedule.size();si+=1){if(schedule[si]==v.itemIndex){activeItem=true;}}}
            }
            titlePair(dc,117,item["name"],activeItem?accent:G.COLOR_WHITE);
            boundedText(dc,130,151,G.FONT_XTINY,v.program.detailLine(v.itemIndex,v.dosePage),accent,212,19);
            pager(dc,168,v.dosePage,v.program.detailPages(v.itemIndex));
            arrow(dc,130,181,false,dim);
            var waitingForBridge=screen==13&&v.bridge.busy;
            button(dc,57,199,146,32,screen==13?(waitingForBridge?"Vent litt":"Start økt"):"Timer",!waitingForBridge);
            if(screen==13){
                label(dc,239,"BACK · Økter",dim);
            }else{livePager(dc,v);}
        } else if(screen==14){
            var status=v.partStatusLabel();
            heading(dc,35,status,status.equals("Del avslutta")?green:accent);
            if(status.equals("Del avslutta")){verdict(dc,65,true,green);}else{label(dc,65,"Registrert arbeid",dim);}
            var sec=v.transitionUntil>0?maxValue(0,(v.transitionUntil-now+999)/1000):0;
            fittedClock(dc,106,sec>0?v.mmss(sec):(v.program.partIndex+1).toString()+"/"+v.program.plan["parts"].size().toString(),G.COLOR_WHITE,48);
            var next=v.program.partIndex+1;
            label(dc,144,sec>0?"Kvile · automatisk start":"Neste del",sec>0?blue:accent);
            if(next<v.program.plan["parts"].size()){
                var part=v.program.plan["parts"][next];
                boundedText(dc,130,169,G.FONT_TINY,part["title"],G.COLOR_WHITE,208,19);
            }
            if(sec==0){button(dc,65,193,130,36,"Start neste",true);}
            else{label(dc,211,"Startar etter kvila",dim);}
            foot(dc,238,"BACK · Avslutt");
        } else if(screen==15){
            var teamResult=v.program.plan!=null&&v.program.plan["sharedCapSeconds"]!=null;
            heading(dc,31,teamResult?"Lagresultat":"AMRAP-resultat",accent);
            var values=[v.program.rounds.toString(),v.program.extra.toString()];
            var fields=v.program.maxExtra()>0?2:1;
            for(var k=0;k<fields;k+=1){
                var y=65+k*63;label(dc,y-10,k==0?(teamResult?"LAGRUNDAR":"RUNDAR"):"EKSTRA REPS",dim);
                editorButtons(dc,k,true);
                boundedText(dc,130,y+20,G.FONT_MEDIUM,values[k],v.resultField==k?accent:G.COLOR_WHITE,100,38);
            }
            button(dc,65,193,130,36,"Stadfest",true);
        } else if(screen==32){
            heading(dc,32,"Endre siste sett",accent);
            trainingTitle(dc,73,v.program.currentItem()["name"],G.COLOR_WHITE);
            editorButtons(dc,1,false);editorButtons(dc,2,false);
            fieldValue(dc,115,v.correctionReps.toString()+" reps",v.correctionField==1);
            fieldValue(dc,157,v.correctionKg<0?"Ukjend kg":(v.correctionKg/4.0).format("%.2f")+" kg",v.correctionField==2);
            var saveRect=hgCorrectionRect(0);var cancelRect=hgCorrectionRect(1);
            fullTarget(dc,saveRect,"Lagre retting",true,false);
            fullTarget(dc,cancelRect,"Avbryt",false,false);
        } else if(screen==17||screen==21){
            heading(dc,32,screen==21?"Neste sett":"Registrer sett",accent);
            var st=v.program;var name=st.currentItem()["name"];
            var values=[name,st.repsKnown?st.reps.toString()+" reps":"Vel reps",st.kgText()];
            for(var k=0;k<3;k+=1){
                var y=56+k*42;
                editorButtons(dc,k,false);
                fieldValue(dc,y+17,values[k],v.editField==k);
            }
            button(dc,50,190,160,35,screen==21?"Bruk dosering":"Lagre sett",true);
            foot(dc,234,st.doseEdited?"Justert · "+(v.editField==2?"Stadfest":"Neste felt"):v.editField==2?"START · Stadfest":"START · Neste");
        } else if(screen==18){
            heading(dc,48,"Avslutt heile økta?",accent);
            label(dc,85,"Behald stadfesta arbeid",dim);
            label(dc,105,"Lagre eller forkast etterpå",dim);
            button(dc,48,125,164,38,"Avslutt",true);
            button(dc,48,171,164,36,"Tilbake",false);
        }else if(screen==19){
            heading(dc,38,"På pause",G.COLOR_WHITE);
            var options=v.pauseOptions();
            pauseButton(dc,42,66,176,38,"Fortset",v.pauseChoice==0,false);
            if(options.size()==3){pauseButton(dc,42,111,176,38,"Avslutt del",v.pauseChoice==1,false);}
            pauseButton(dc,53,156,154,38,"Avslutt økt",v.pauseChoice==options.size()-1,true);
            if(!hgSimpleProfile()){if(v.prefs.touchRequired){button(dc,66,202,128,27,"Meir",false);foot(dc,242,"START ×2 · Neste");}
            else{foot(dc,218,"START · Vel");}}
        }else if(screen==20){
            var pw=v.pulswerk;
            heading(dc,25,v.finishReason.equals("incomplete")?"Ufullført økt":"Økt ferdig",accent);
            fittedClock(dc,53,v.mmss(v.sessionWorkSeconds(now)),G.COLOR_WHITE,32);
            boundedText(dc,130,79,G.FONT_XTINY,"Snitt "+pw.bpm(pw.average)+" · Maks "+pw.bpm(pw.maximum),G.COLOR_WHITE,210,19);
            boundedText(dc,130,98,G.FONT_XTINY,pw.calories==null?"Kcal · ikkje tilgjengeleg":pw.calories.toString()+" kcal",dim,210,19);
            boundedText(dc,130,117,G.FONT_XTINY,reviewSummary(v,e),G.COLOR_WHITE,214,19);
            var saveLabel=v.needsZeroSetReview()?"Lagre utan sett":"Lagre økt";
            var values=[saveLabel,"Detaljar","Forkast"];
            for(var k=0;k<3;k+=1){
                var rr=hgReviewRect(k,hgSimpleProfile());var y=rr[1];var mid=y+idiv(rr[3],2);
                var chosen=v.reviewChoice==k;
                // Strong full-row focus, independent of label length.
                var col=k==2?red:accent;
                if(chosen){dc.setColor(col,G.COLOR_TRANSPARENT);dc.fillRoundedRectangle(rr[0],y,rr[2],rr[3],14);}
                else{dc.setColor(track,G.COLOR_TRANSPARENT);dc.drawRoundedRectangle(rr[0],y,rr[2],rr[3],14);}
                boundedText(dc,130,mid,G.FONT_SMALL,values[k],chosen?G.COLOR_BLACK:G.COLOR_WHITE,rr[2]-16,25);
                if(chosen){var ax=rr[0]+10;dc.setColor(G.COLOR_BLACK,G.COLOR_TRANSPARENT);dc.setPenWidth(2);dc.drawLine(ax,mid-4,ax+4,mid);dc.drawLine(ax+4,mid,ax,mid+4);dc.setPenWidth(1);}
            }
            if(!hgSimpleProfile()){foot(dc,238,"START · Vel");}
        }else if(screen==29){
            var pw=v.pulswerk;
            heading(dc,32,v.reviewPage==0?"Treningsdata":"Pulssoner",accent);
            if(v.reviewPage==0){
                var sets=v.program.active?v.program.totalSets():v.strength.rows.size();
                var reps=v.program.active?v.program.totalReps():v.strength.totalReps();
                var volume=v.program.active?v.program.knownVolume():v.strength.knownVolume();
                meta(dc,65,"Garmin-tid "+(pw.recordedMillis==null?"--":v.mmss(idiv(pw.recordedMillis,1000))),G.COLOR_WHITE);
                meta(dc,88,pw.trainingEffect==null?"Training Effect · --":"Training Effect "+pw.trainingEffect.format("%.1f"),dim);
                rule(dc,103);
                meta(dc,120,sets>0?sets.toString()+" sett · "+reps.toString()+" logga reps":reviewSummary(v,e),G.COLOR_WHITE);
                meta(dc,144,sets>0?"Kjent volum "+volume.format("%.1f")+" kg":v.program.active?"Resultat per treningsdel":"Ingen registrerte sett",accent);
                label(dc,169,pw.validSamples.toString()+" pulsmålingar",dim);
            }else{
                var total=pw.zoneTotal();
                var colors=[dim,blue,0x00AA55,green,accent,red,red];
                for(var i=1;i<=5;i+=1){
                    var y=48+i*22;var share=total>0?pw.zoneSamples[i]/(total*1.0):0;
                    text(dc,69,y,G.FONT_XTINY,"S"+i.toString(),G.COLOR_WHITE);
                    dc.setColor(track,G.COLOR_TRANSPARENT);dc.setPenWidth(4);dc.drawLine(86,y,160,y);
                    if(share>0){dc.setColor(colors[i],G.COLOR_TRANSPARENT);dc.drawLine(86,y,86+share*74,y);}
                    dc.setPenWidth(1);text(dc,188,y,G.FONT_XTINY,total>0?(share*100).toNumber().toString()+"%":"--",G.COLOR_WHITE);
                }
                label(dc,181,total>0?"Av målingar med kjend sone":"Ingen sonedata",dim);
            }
            button(dc,65,193,130,36,v.reviewPage==0&&v.canReviewSets()?"Registrer sett":"Tilbake",true);
            pager(dc,237,v.reviewPage,2);
        }else if(screen==30){
            heading(dc,31,"Etterregistrering",accent);
            label(dc,51,"Vel del og øving",dim);
            editorButtons(dc,0,true);fieldValue(dc,87,v.reviewPart()["title"],v.reviewField==0);
            editorButtons(dc,1,true);fieldValue(dc,150,v.reviewMovement()["name"],v.reviewField==1);
            var outstanding=v.program.reviewOutstanding(v.reviewPartNo(),v.reviewItem);
            label(dc,177,v.reviewNotice==null?v.program.reviewCount(v.reviewPartNo(),v.reviewItem).toString()+" logga"+(outstanding>0?" · "+outstanding.toString()+" att":""):v.reviewNotice,dim);
            button(dc,50,190,160,35,"Neste",true);
            foot(dc,234,"BACK · Tilbake");
        }else if(screen==31){
            heading(dc,31,"Legg til sett",accent);
            var kg=v.reviewKg<0?"Ukjend":(v.reviewKg/4.0).format("%.2f")+" kg";
            var values=[v.reviewRepsKnown?v.reviewReps.toString()+" reps":"VEL REPS",kg,v.reviewCount.toString()+" nye sett"];
            for(var i=0;i<3;i+=1){editorButtons(dc,i,false);fieldValue(dc,73+i*42,values[i],v.reviewField==i);}
            button(dc,50,190,160,35,"Stadfest "+v.reviewCount.toString()+" sett",v.reviewRepsKnown);
            var pending=v.program.reviewOutstanding(v.reviewPartNo(),v.reviewItem);
            foot(dc,234,v.reviewNotice!=null?v.reviewNotice:v.reviewField==2&&v.reviewCount==1&&pending>1?"− vel "+pending.toString()+" att":"BACK · Avbryt");
        }
    }
}
