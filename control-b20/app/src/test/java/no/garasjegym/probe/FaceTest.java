package no.garasjegym.probe;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.*;
import org.robolectric.annotation.*;
import android.graphics.*;
import android.view.*;
import java.io.*;
import static org.junit.Assert.*;
@RunWith(RobolectricTestRunner.class)
@Config(sdk=33)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
public class FaceTest {
 @Test public void view()throws Exception{
  try(var c=Robolectric.buildActivity(MainActivity.class).setup()){
   MainActivity m=c.get();
   Deck d=m.deck;
   m.mode(6);
   Face f=m.face;
   assertFalse(m.editMode);
   for(int width:new int[]{320,420,1072}){
    f.measure(View.MeasureSpec.makeMeasureSpec(width,View.MeasureSpec.EXACTLY),0);
    f.layout(0,0,width,f.getMeasuredHeight());
    assertEquals(12,f.getChildCount());
    for(int i=0;i<12;i++){
     View v=f.getChildAt(i);assertTrue(v.isClickable());
     assertTrue(v.getLeft()>=0&&v.getRight()<=width);
     assertTrue(v.getTop()>=0&&v.getBottom()<=f.getHeight());
     assertEquals(i,d.slot(d.route(Deck.keys[i])));
    }
   }
   Bitmap b=Bitmap.createBitmap(f.getWidth(),f.getHeight(),Bitmap.Config.ARGB_8888);
   Canvas canvas=new Canvas(b);canvas.drawColor(0xff09111d);f.draw(canvas);
   try(FileOutputStream stream=new FileOutputStream("build/panel.png")){assertTrue(b.compress(Bitmap.CompressFormat.PNG,100,stream));}
   for(int mode=0;mode<7;mode++){m.mode(mode); for(int n=1;n<=6;n++)assertTrue(Icons.jpeg(d,n,60,0).length>100);}
   m.mode(2);
   assertTrue(d.bind(9,0x50,true));assertEquals(0x91,d.route(0x50));assertEquals(0x90,d.route(0x51));assertEquals(0x51,d.route(0x91));
   assertTrue(d.bind(6,0x30,false));assertEquals(0x25,d.route(0x30));assertEquals(0x30,d.route(0x25));
   assertFalse(d.bind(6,1,false));
   m.editToggle.performClick();assertTrue(m.editMode);m.face.targets[10].performClick();
   assertTrue(org.robolectric.shadows.ShadowAlertDialog.getLatestAlertDialog().isShowing());
   org.robolectric.shadows.ShadowAlertDialog.getLatestAlertDialog().dismiss();
   m.editToggle.performClick();assertFalse(m.editMode);
   d.set(0,5,0,"BAR","");m.face.targets[0].performClick();assertEquals(1,m.session.sets);
  }
 }
}
