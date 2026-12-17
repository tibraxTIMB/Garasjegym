using Toybox.WatchUi as Ui;
using Toybox.Graphics as G;
using Toybox.Math as M;

// UHRWERK 3: native menu engine, custom reusable visual components.
// No network, storage, session or input state in this module.
function hgAccent(theme){
    return theme.equals("blue")?0x00AAFF:theme.equals("white")?0xFFFFFF:theme.equals("red")?0xFF5555:0xFFAA00;
}
function hgMenuText(dc,value,y,font,color,width){
    if(value==null||width<=0){return;}
    var out=value;var n=value.length();
    while(n>0&&dc.getTextWidthInPixels(out,font)>width){
        n-=1;out=value.substring(0,n)+"…";
    }
    if(dc.getTextWidthInPixels(out,font)>width){return;}
    dc.setColor(color,G.COLOR_TRANSPARENT);
    dc.drawText(dc.getWidth()/2,y,font,out,G.TEXT_JUSTIFY_CENTER|G.TEXT_JUSTIFY_VCENTER);
}
class HgMenuLabel extends Ui.Drawable {
    var title;var subtitle;var ink;var isTitle;var focused=false;
    function initialize(t,s,c,header){
        Drawable.initialize({});
        title=t;subtitle=s;ink=c;isTitle=header;
    }
    function draw(dc){
        var w=dc.getWidth();var h=dc.getHeight();
        // Native menu owns clipping, placement and scroll. Use the actual item context.
        var cap=(w*0.82).toNumber();
        if(isTitle){
            hgMenuText(dc,title,h/2,G.FONT_SMALL,ink,cap);return;
        }
        if(focused){
            dc.setColor(0x25282B,G.COLOR_TRANSPARENT);
            dc.fillRoundedRectangle((w-cap)/2,2,cap,h-4,6);
            dc.setColor(ink,G.COLOR_TRANSPARENT);
            dc.fillRoundedRectangle((w-cap)/2,h-5,cap,2,1);
        }
        // Prefer full readable labels on every profile, using measured native metrics.
        // The native menu still owns focus, scrolling and selection.
        var font=G.FONT_MEDIUM;
        var titleHeight=subtitle==null?h-12:(h*0.48).toNumber();
        if(dc.getTextWidthInPixels(title,font)>cap||dc.getFontHeight(font)>titleHeight){font=G.FONT_SMALL;}
        if(dc.getTextWidthInPixels(title,font)>cap||dc.getFontHeight(font)>titleHeight){font=G.FONT_TINY;}
        if(dc.getTextWidthInPixels(title,font)>cap||dc.getFontHeight(font)>titleHeight){font=G.FONT_XTINY;}
        var center=subtitle==null?h/2:h*0.29;
        if(dc.getFontHeight(font)<=titleHeight){hgMenuText(dc,title,center,font,G.COLOR_WHITE,cap);}
        if(subtitle!=null){
            var subFont=G.FONT_SMALL;
            var subHeight=(h*0.32).toNumber();
            if(dc.getTextWidthInPixels(subtitle,subFont)>cap||dc.getFontHeight(subFont)>subHeight){subFont=G.FONT_TINY;}
            if(dc.getTextWidthInPixels(subtitle,subFont)>cap||dc.getFontHeight(subFont)>subHeight){subFont=G.FONT_XTINY;}
            if(dc.getFontHeight(subFont)<=subHeight){hgMenuText(dc,subtitle,h*0.73,subFont,0xAAAAAA,cap);}
        }
    }
}
class HgMenuCard extends Ui.CustomMenuItem {
    var labelView;
    function initialize(id,title,subtitle,accent){
        labelView=new HgMenuLabel(title,subtitle,accent,false);
        CustomMenuItem.initialize(id,{:drawable=>labelView});
    }
    function draw(dc){
        labelView.focused=isFocused();labelView.draw(dc);
    }
}
class HgMenuFactory {
    var ink;
    function initialize(accent){ink=accent;}
    function create(title){
        return new Ui.CustomMenu(hgMenuRowHeight(),G.COLOR_BLACK,{:title=>new HgMenuLabel(title,null,ink,true)});
    }
    function add(menu,id,title,subtitle){
        menu.addItem(new HgMenuCard(id,title,subtitle,ink));
    }
}

 // Number picker is lazy: it creates only the currently visible values.
class HgNumberFactory extends Ui.PickerFactory {
    var low;var high;var step;
    function initialize(a,b,c){low=a;high=b;step=c;}
    function getSize(){return ((high-low)/step).toNumber()+1;}
    function getValue(index){return low+index*step;}
    function getDrawable(index,selected){
        return new Ui.Text({:text=>getValue(index).toString(),:color=>selected?G.COLOR_WHITE:0xAAAAAA,:font=>G.FONT_MEDIUM,:justification=>G.TEXT_JUSTIFY_CENTER|G.TEXT_JUSTIFY_VCENTER});
    }
}
class HgNumberDelegate extends Ui.PickerDelegate {
    var target;var selectedMode;var selectedField;
    function initialize(v,m,f){PickerDelegate.initialize();target=v;selectedMode=m;selectedField=f;}
    function onAccept(values){
        Ui.popView(Ui.SLIDE_IMMEDIATE);
        if(values.size()==1){target.acceptQuickNumber(selectedMode,selectedField,values[0]);}
        return true;
    }
    function onCancel(){Ui.popView(Ui.SLIDE_IMMEDIATE);return true;}
}
