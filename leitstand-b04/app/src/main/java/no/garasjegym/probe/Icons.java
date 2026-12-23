package no.garasjegym.probe;
import android.graphics.*;
import java.io.ByteArrayOutputStream;
class Icons {
 static final String[] names={"Førre","Spel / pause","Neste","Lågare","Snakk","Høgare"};
 static final int[] colors={0xff79ccff,0xffffac54,0xff79ccff,0xff94e7cd,0xffffd46f,0xff94e7cd};
 static Bitmap icon(int k,int side,int angle){
  Bitmap bmp=Bitmap.createBitmap(side,side,Bitmap.Config.ARGB_8888);
  Canvas c=new Canvas(bmp);c.scale(side/64f,side/64f);c.rotate(angle,32,32);c.drawColor(0xff10171e);
  Paint pen=new Paint(Paint.ANTI_ALIAS_FLAG);pen.setColor(colors[k-1]);pen.setStrokeWidth(5);pen.setStrokeCap(Paint.Cap.ROUND);
  c.save();
  if(k==1||k==3){
   if(k==1)c.scale(-1,1,32,32);
   triangle(c,pen,16,16,38,32,16,48);c.drawLine(46,17,46,47,pen);
  }else if(k==2){
   triangle(c,pen,11,16,32,32,11,48);
   c.drawLine(39,19,39,45,pen);c.drawLine(50,19,50,45,pen);
  }else if(k==5){
   c.drawRoundRect(10,13,54,44,10,10,pen);triangle(c,pen,18,41,18,53,32,41);
   pen.setColor(0xff10171e);for(int x=22;x<=42;x+=10)c.drawCircle(x,29,2.7f,pen);
  }else{
   c.drawLine(16,32,48,32,pen);if(k==6)c.drawLine(32,16,32,48,pen);
  }
  c.restore();return bmp;
 }
 static void triangle(Canvas c, Paint p,int a,int b,int x,int y,int i,int j){
  Path t=new Path();t.moveTo(a,b);t.lineTo(x,y);t.lineTo(i,j);t.close();c.drawPath(t,p);
 }
 static byte[] jpeg(int id,int size,int angle){
  Bitmap b=icon(id,size,angle);ByteArrayOutputStream out=new ByteArrayOutputStream();
  if(!b.compress(Bitmap.CompressFormat.JPEG,92,out))throw new IllegalStateException();
  b.recycle();return out.toByteArray();
 }
}
