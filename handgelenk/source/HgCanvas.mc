using Toybox.Math as M;
using Toybox.Graphics as G;

// All existing render geometry and input hit regions share a 260-unit logical canvas.
// Native fonts are NOT bitmap scaled: their real device metrics are measured in logical units.
// Square round screens have equal x/y scale; actual DC side is authoritative.
class HgCanvas {
    var raw;var side;var ox;var oy;
    function initialize(dc){
        raw=dc;side=minValue(dc.getWidth(),dc.getHeight());
        ox=(dc.getWidth()-side)/2;oy=(dc.getHeight()-side)/2;
    }
    function scale(v){return M.round(v*side/260.0).toNumber();}
    function sx(v){return ox+scale(v);}
    function sy(v){return oy+scale(v);}
    function metric(v){return M.ceil(v*260.0/side).toNumber();}
    function ink(v){
        if(!hgAmoled()){return v;}
        if(v==0xFFAA00){return 0xFFAC42;}
        if(v==0x555555){return 0x34383E;}
        if(v==0xAAAAAA){return 0xC4C7CE;}
        if(v==0x00FF55){return 0x57DDA0;}
        if(v==0x00AAFF){return 0x63BCFF;}
        if(v==0xFF5555){return 0xFF6476;}
        return v;
    }
    function getFontHeight(f){return metric(raw.getFontHeight(f));}
    function getTextWidthInPixels(s,f){return metric(raw.getTextWidthInPixels(s,f));}
    function setColor(f,b){raw.setColor(ink(f),ink(b));}
    function clear(){raw.clear();}
    function setPenWidth(w){raw.setPenWidth(maxValue(1,scale(w)));}
    function drawText(x,y,f,s,j){raw.drawText(sx(x),sy(y),f,s,j);}
    function drawLine(x,y,x2,y2){raw.drawLine(sx(x),sy(y),sx(x2),sy(y2));}
    function drawCircle(x,y,r){raw.drawCircle(sx(x),sy(y),scale(r));}
    function fillCircle(x,y,r){raw.fillCircle(sx(x),sy(y),scale(r));}
    function drawRoundedRectangle(x,y,w,h,r){raw.drawRoundedRectangle(sx(x),sy(y),scale(w),scale(h),scale(r));}
    function fillRoundedRectangle(x,y,w,h,r){raw.fillRoundedRectangle(sx(x),sy(y),scale(w),scale(h),scale(r));}
    function drawArc(x,y,r,d,start,finish){raw.drawArc(sx(x),sy(y),scale(r),d,start,finish);}
}
