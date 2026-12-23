package no.garasjegym.probe;
import android.graphics.*;
import java.io.ByteArrayOutputStream;
class Icons {
 static final String[] choices={"PLAY","LIST","BAR","TIME","STOP","BOLT","MIC","SUN","MOON","PREV","NEXT","MUSIC","+1","−1","GG","WOD","AUTO","PR","RX","OFF"};
 static Bitmap icon(String s,int color,int side,int angle){
  Bitmap b=Bitmap.createBitmap(side,side,Bitmap.Config.ARGB_8888);
  Canvas c=new Canvas(b);c.scale(side/64f,side/64f);c.rotate(angle,32,32);c.drawColor(0xff101b2a);
  Paint p=new Paint(3);p.setColor(color);p.setStrokeCap(Paint.Cap.ROUND);p.setStrokeJoin(Paint.Join.ROUND);p.setStrokeWidth(4);p.setStyle(Paint.Style.STROKE);
  switch(s){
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
 static byte[] jpeg(Deck d,int id,int size,int angle){
  Bitmap b=icon(d.symbol(id-1),Deck.colors[d.tint(id-1)],size,angle);ByteArrayOutputStream out=new ByteArrayOutputStream();
  if(!b.compress(Bitmap.CompressFormat.JPEG,92,out))throw new IllegalStateException();
  b.recycle();return out.toByteArray();
 }
}
