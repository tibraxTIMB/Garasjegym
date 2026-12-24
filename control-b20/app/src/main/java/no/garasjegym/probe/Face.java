package no.garasjegym.probe;
import android.graphics.*;
import android.view.*;
import android.widget.*;
import android.content.*;
import java.util.Random;

/** Logical coordinates measured from the front of the AKP03E. */
final class Face extends ViewGroup {
 static final int[] X={91,165,239,91,165,239,91,165,239,380,334,432};
 static final int[] Y={82,82,82,156,156,156,253,253,253,115,246,246};
 final Paint p=new Paint(Paint.ANTI_ALIAS_FLAG|Paint.FILTER_BITMAP_FLAG);
 final Deck deck;
 int active=-1;
 Bitmap surface;
 final Bitmap[] keys=new Bitmap[6];
 final View[] targets=new View[12];
 Face(MainActivity owner){
  super(owner);deck=owner.deck;setWillNotDraw(false);
  for(int i=0;i<12;i++){
   int id=i;
   if(i<6)keys[i]=Icons.tile(deck,i,152,0);
   View v=targets[i]=new View(owner){
    @Override public String getAccessibilityClassName(){return "android.widget.Button";}
   };
   v.setContentDescription(Deck.slots[i]+", "+deck.title(i)+(i>=9?", vri for "+Deck.wheels[deck.wheel(i-9)]:""));
   v.setFocusable(true);v.setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_YES);
   v.setOnClickListener(x->{if(owner.editMode)owner.edit(id);else owner.press(id);});
   v.setOnLongClickListener(x->{owner.edit(id);return true;});
   v.setOnFocusChangeListener((x,focus)->invalidate());
   addView(v);
  }
 }
 void pulse(int slot){if(active!=slot){active=slot;invalidate();}}
 @Override protected void onMeasure(int w,int h){
  int width=MeasureSpec.getSize(w);
  setMeasuredDimension(width,Math.round(width*338f/536));
  for(int i=0;i<12;i++){
   int s=MeasureSpec.makeMeasureSpec(Math.round(width*(i==9?144f:i>=10?88f:74f)/536),MeasureSpec.EXACTLY);
   targets[i].measure(s,s);
  }
 }
 @Override protected void onLayout(boolean change,int l,int t,int r,int b){
  float z=getWidth()/536f;
  for(int i=0;i<12;i++){
   int d=targets[i].getMeasuredWidth(),x=Math.round((12+X[i])*z-d/2f),y=Math.round((12+Y[i])*z-d/2f);
   targets[i].layout(x,y,x+d,y+d);
  }
 }
 void color(int c){p.setShader(null);p.setColor(c);p.setStyle(Paint.Style.FILL);}
 void grad(float y,float end,int...colors){color(Color.WHITE);p.setShader(new LinearGradient(0,y,0,end,colors,null,Shader.TileMode.CLAMP));}
 void rr(Canvas c,float x,float y,float w,float h,float rad){c.drawRoundRect(x,y,x+w,y+h,rad,rad,p);}
 void disk(Canvas c,float y,float r){c.drawCircle(0,y,r,p);}
 void metal(Canvas c,float r,int a,int b,int d){
  color(Color.WHITE);p.setShader(new SweepGradient(0,0,new int[]{a,b,d,b,a,b,d,b,a},null));
  disk(c,0,r);
 }
 void knob(Canvas c,int r){
  for(int n=13;n>0;n--){color(0x09000000);c.drawCircle(3,6,r+n*.75f,p);}
  color(0xff090a0c);disk(c,5,r);
  metal(c,r,0xff15161a,0xff434549,0xff9d9ea0);
  for(int n=0;n<120;n++){color(0x99060708);p.setStrokeWidth(.9f);c.drawLine(0,r-6,0,r,p);c.rotate(3);}
  color(0xff0a0a0d);disk(c,0,r-4);
  grad(-r,r,0xffc3c5c9,0xff525459,0xff161619);disk(c,-1,r-6);
  c.translate(0,-1);c.rotate(-28);metal(c,r-7,0xff26272a,0xff424347,0xff64666a);
  for(int n=2;n<r-7;n++){color(n%2==0?0x18000000:0x09ffffff);p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(.6f);disk(c,0,n);}
 }
 void drawFace(Canvas c){
  for(int n=9;n>0;n--){color(0x10000000);rr(c,-n,5-n,512+2*n,312+2*n,16+n);}
  color(0xff050607);rr(c,0,0,512,316,15);
  grad(0,312,0xffa0a1a5,0xff424448,0xff141518);rr(c,1,1,510,311,14);
  color(0xff1b1c1e);rr(c,2,2,508,309,13);
  color(-1);p.setShader(new LinearGradient(75,0,400,317,0xff45464a,0xff26272b,Shader.TileMode.CLAMP));
  rr(c,3,3,506,306,12);
  Random rnd=new Random(303);
  p.setStrokeWidth(.65f);
  for(int n=0;n<21000;n++){color((n&1)==0?0x1affffff:0x24000000);c.drawPoint(11+rnd.nextFloat()*490,9+rnd.nextFloat()*292,p);}
  color(0xffc3c3c5);p.setTextAlign(Paint.Align.CENTER);p.setTextSize(13);p.setTypeface(Typeface.DEFAULT_BOLD);p.setLetterSpacing(.32f);c.drawText("AJAZZ",272,32,p);p.setLetterSpacing(0);
  p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(1.6f);
  Path mark=new Path();mark.moveTo(208,37);mark.lineTo(223,12);mark.lineTo(238,37);mark.lineTo(230,34);mark.lineTo(223,23);mark.lineTo(216,34);mark.close();c.drawPath(mark,p);c.drawCircle(223,32,6,p);
  for(int i=0;i<12;i++){
   c.save();c.translate(X[i],Y[i]);
   if(i<6){
    for(int n=6;n>0;n--){color(0x16000000);rr(c,-32-n,-29-n,64+2*n,64+2*n,8+n);}
    grad(-32,34,0xff0d0d0f,0xff28282a,0xff98999c);rr(c,-33,-32,66,67,8);
    color(0xff050608);rr(c,-33,-33,66,65,8);
    color(0xff101b2a);rr(c,-30,-30,60,59,6);
    color(-1);c.drawBitmap(keys[i],null,new RectF(-30,-31,30,29),p);
    grad(-31,27,0x27ffffff,0x00ffffff,0x08000000);rr(c,-31,-31,62,60,6);
   }else if(i<9){
    if((deck.profile()==6?0:Math.min(2,deck.profile()))==i-6){color(0xffffad52);disk(c,0,32);}
    color(deck.profile()==i-6?0xffffbc6c:0xfff0f2f4);p.setTextSize(12);p.setLetterSpacing(.06f);c.drawText(Deck.titles[deck.profile()==6?(i==6?6:i-6):i==8?Math.max(2,deck.profile()):i-6].toUpperCase(java.util.Locale.ROOT),0,-39,p);p.setLetterSpacing(0);
    grad(-28,28,0xff151518,0xff707075);disk(c,0,29);color(0xff0a0b0d);disk(c,0,27);
    grad(-26,26,0xff525458,0xff232427);disk(c,0,26);
    color(0xff050608);disk(c,0,22);grad(-20,20,0xff151518,0xff313235,0xff55565a);disk(c,1,19);
   }else{
    color(0xffd8dee6);p.setTextSize(12);p.setLetterSpacing(.08f);
    c.drawText(i==9?"VOLUM":i==10?"LYS":"LYS",0,i==9?85:48,p);p.setLetterSpacing(0);
    knob(c,i==9?58:28);
   }
   c.restore();
  }
 }
 @Override protected void onDraw(Canvas c){
  if(getWidth()==0)return;
  int width=Math.min(1500,getWidth());
  if(surface==null||surface.getWidth()!=width){
   surface=Bitmap.createBitmap(width,Math.round(width*338f/536),Bitmap.Config.ARGB_8888);
   Canvas layer=new Canvas(surface);layer.scale(width/536f,width/536f);layer.translate(12,12);drawFace(layer);
  }
  color(-1);c.drawBitmap(surface,null,new Rect(0,0,getWidth(),getHeight()),p);
  c.save();c.scale(getWidth()/536f,getWidth()/536f);c.translate(12,12);
  for(int i=0;i<12;i++)if(i==active||targets[i].hasFocus()){
    color(0xffffad52);p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(3);
    if(i<6)rr(c,X[i]-34,Y[i]-34,68,69,9);else c.drawCircle(X[i],Y[i],i==9?62:32,p);
  }
  c.restore();
 }
}
