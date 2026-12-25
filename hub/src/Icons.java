package no.garasjegym.start;
import android.graphics.*;
import java.io.ByteArrayOutputStream;
class Icons {
 static final String[] choices={"PLAY","LIST","BAR","TIME","STOP","BOLT","MIC","SUN","MOON","PREV","NEXT","MUSIC","+1","−1","GG","WOD","AUTO","PR","RX","OFF","TEAM","USER","CAL","LOG","PLAN","BOOK","APPS","SPOT","CHECK","HOME","FLAG","BELL","HEART","STAR","BACK","01","02","03","04","05","AMRAP","EMOM","PT","LAP","REST","PM5","ERG","CROWN","STORM","EYE","DISC","SOUND"};
 static Bitmap icon(String s,int color,int side,int angle){
  Bitmap b=Bitmap.createBitmap(side,side,Bitmap.Config.ARGB_8888);
  Canvas c=new Canvas(b);c.scale(side/64f,side/64f);c.rotate(angle,32,32);c.drawColor(0xff101b2a);
  Paint p=new Paint(3);p.setColor(color);p.setStrokeCap(Paint.Cap.ROUND);p.setStrokeJoin(Paint.Join.ROUND);p.setStrokeWidth(4);p.setStyle(Paint.Style.STROKE);
  switch(s){
   case "CROWN":poly(c,p,5,16,20,29,32,7,44,29,59,16,52,44,12,44);c.drawLine(15,52,49,52,p);break;
   case "STORM":for(int j=0;j<3;j++){Path wind=new Path();wind.moveTo(6+j*4,20+j*13);wind.cubicTo(22,4+j*13,39,36+j*13,58-j*4,18+j*13);c.drawPath(wind,p);}break;
   case "EYE":Path eye=new Path();eye.moveTo(5,32);eye.quadTo(32,-1,59,32);eye.quadTo(32,65,5,32);c.drawPath(eye,p);c.drawCircle(32,32,10,p);p.setStyle(Paint.Style.FILL);c.drawOval(29,22,35,42,p);break;
   case "DISC":c.drawCircle(32,32,25,p);c.drawCircle(32,32,7,p);c.drawArc(15,15,49,49,185,72,false,p);c.drawArc(15,15,49,49,5,72,false,p);break;
   case "SOUND":poly(c,p,6,24,17,24,32,10,32,54,17,40,6,40);c.drawArc(22,18,48,46,-47,94,false,p);c.drawArc(12,8,58,56,-47,94,false,p);break;
   case "TEAM":case "USER":
    c.drawCircle(30,21,9,p);c.drawArc(12,36,48,65,180,180,false,p);
    if(s.equals("TEAM")){c.drawArc(38,13,52,29,-80,160,false,p);c.drawArc(34,35,58,59,270,90,false,p);}break;
   case "CAL":case "PLAN":c.drawRoundRect(9,15,55,54,6,6,p);c.drawLine(9,26,55,26,p);c.drawLine(20,9,20,20,p);c.drawLine(44,9,44,20,p);
    c.drawLine(22,39,29,45,p);c.drawLine(29,45,42,34,p);break;
   case "LOG":c.drawLine(12,52,54,52,p);p.setStrokeWidth(8);for(int x=16;x<=48;x+=16)c.drawLine(x,42,x,44-x*.7f,p);break;
   case "BOOK":c.drawRoundRect(8,14,56,50,5,5,p);c.drawLine(32,14,32,50,p);break;
   case "APPS":for(int x=10;x<45;x+=25)for(int y=10;y<45;y+=25)c.drawRoundRect(x,y,x+18,y+18,4,4,p);break;
   case "CHECK":c.drawLine(9,32,26,48,p);c.drawLine(26,48,55,16,p);break;
   case "BACK":c.drawLine(43,11,20,32,p);c.drawLine(20,32,43,53,p);break;
   case "HOME":poly(c,p,5,31,32,8,59,31,50,31,50,54,36,54,36,38,28,38,28,54,14,54,14,31);break;
   case "FLAG":c.drawLine(15,55,15,9,p);poly(c,p,15,10,55,22,15,36);break;
   case "BELL":c.drawArc(15,10,49,53,180,180,false,p);c.drawLine(15,31,10,46,p);c.drawLine(49,31,54,46,p);c.drawLine(10,46,54,46,p);c.drawLine(29,54,35,54,p);break;
   case "STAR":poly(c,p,32,4,40,23,60,24,44,38,49,58,32,47,15,58,20,38,4,24,24,23);break;
   case "HEART":Path heart=new Path();heart.moveTo(32,54);heart.cubicTo(-17,21,16,-2,32,19);heart.cubicTo(48,-2,81,21,32,54);p.setStyle(Paint.Style.FILL);c.drawPath(heart,p);break;
   case "SPOT":p.setStyle(Paint.Style.FILL);p.setColor(0xff1ed760);c.drawCircle(32,32,27,p);p.setStyle(Paint.Style.STROKE);p.setColor(0xff071410);
    for(int j=0;j<3;j++){Path curve=new Path();curve.moveTo(15+j*2,23+j*9);curve.quadTo(33,17+j*9,49-j*2,26+j*9);c.drawPath(curve,p);}break;

   case "PLAY": poly(c,p,11,14,11,50,37,32);c.drawLine(43,17,43,47,p);c.drawLine(53,17,53,47,p);break;
   case "LIST":for(int y=17;y<50;y+=15){c.drawPoint(13,y,p);c.drawLine(24,y,51,y,p);}break;
   case "BAR":c.drawLine(7,32,57,32,p);for(int x:new int[]{12,20,44,52}){int r=x==12||x==52?9:16;p.setStrokeWidth(6);c.drawLine(x,32-r,x,32+r,p);}break;
   case "TIME":c.drawCircle(32,36,19,p);c.drawLine(26,8,38,8,p);c.drawLine(32,8,32,16,p);c.drawLine(32,36,40,26,p);break;
   case "STOP":c.drawRoundRect(15,15,49,49,5,5,p);break;
   case "BOLT":poly(c,p,37,5,13,36,29,36,25,59,52,25,35,25);break;
   case "MIC":c.drawRoundRect(24,8,40,37,8,8,p);c.drawArc(16,14,48,46,0,180,false,p);c.drawLine(32,46,32,55,p);c.drawLine(23,55,41,55,p);break;
   case "SUN":c.drawCircle(32,32,11,p);for(int i=0;i<8;i++){c.drawLine(32,8,32,13,p);c.rotate(45,32,32);}break;
   case "MOON":p.setStyle(Paint.Style.FILL);c.drawCircle(31,33,21,p);p.setColor(0xff101b2a);c.drawCircle(41,24,19,p);break;
   case "PREV":case "NEXT":if(s.equals("PREV"))c.rotate(180,32,32);poly(c,p,15,15,15,49,43,32);c.drawLine(49,16,49,48,p);break;
   case "MUSIC":c.drawLine(22,44,22,18,p);c.drawLine(22,18,48,12,p);c.drawLine(48,12,48,38,p);p.setStyle(Paint.Style.FILL);c.drawOval(8,40,24,53,p);c.drawOval(34,34,50,47,p);break;
   default:p.setStyle(Paint.Style.FILL);p.setTypeface(Typeface.DEFAULT_BOLD);p.setTextSize(34);p.setTextAlign(Paint.Align.CENTER);
    p.setTextSize(Math.min(34,34*52/Math.max(1,p.measureText(s))));c.drawText(s,32,32-(p.ascent()+p.descent())/2,p);
  }
  return b;
 }
 static void poly(Canvas c,Paint p,int...a){Path t=new Path();t.moveTo(a[0],a[1]);for(int i=2;i<a.length;i+=2)t.lineTo(a[i],a[i+1]);t.close();p.setStyle(Paint.Style.FILL);c.drawPath(t,p);p.setStyle(Paint.Style.STROKE);}
 static Bitmap tile(Deck d,int i,int size,int angle){
  return render(d.ctx,d.display(i),d.color(i),d.caption(i),size,angle);
 }
 static Bitmap render(android.content.Context ctx,String sym,int color,String title,int size,int angle){
  Bitmap b=Bitmap.createBitmap(size,size,Bitmap.Config.ARGB_8888);
  Canvas c=new Canvas(b);c.scale(size/64f,size/64f);c.rotate(angle,32,32);c.drawColor(0xff101b2a);
  Paint p=new Paint(3);
  boolean drawn=false;
  if(sym.equals("SPOT")||sym.equals("GG")||sym.startsWith("app:"))try{
   android.graphics.drawable.Drawable logo=sym.equals("GG")?ctx.getDrawable(no.garasjegym.start.R.drawable.gym):
    sym.equals("SPOT")?ctx.getPackageManager().getApplicationIcon("com.spotify.music"):
    ctx.getPackageManager().getActivityIcon(android.content.ComponentName.unflattenFromString(sym.substring(4)));
   logo=logo.mutate();logo.setBounds(15,4,49,38);logo.draw(c);drawn=true;
  }catch(Exception ignored){}
  if(!drawn)c.drawBitmap(icon(sym.startsWith("app:")?"APPS":sym,color,92,0),null,new RectF(10,-1,54,43),p);
  p.setTextAlign(Paint.Align.CENTER);p.setColor(0xfff8fbff);p.setTypeface(Typeface.create("sans-serif-condensed",Typeface.BOLD));p.setTextSize(16);
  title=title.trim().toUpperCase(java.util.Locale.ROOT);
  p.setTextSize(Math.max(11,Math.min(16,16*59/Math.max(1,p.measureText(title)))));
  while(p.measureText(title)>60&&title.length()>1)title=title.substring(0,title.offsetByCodePoints(title.length(),-1));
  c.drawText(title,32,57,p);
  return b;
 }
 static byte[] jpeg(Deck d,int id,int size,int angle){
  Bitmap b=tile(d,id-1,size,angle);ByteArrayOutputStream out=new ByteArrayOutputStream();
  if(!b.compress(Bitmap.CompressFormat.JPEG,92,out))throw new IllegalStateException();
  b.recycle();return out.toByteArray();
 }
}

