package no.garasjegym.probe;
import android.app.*;
import android.os.*;
import android.content.*;
public class Entry extends Activity {
 @Override public void onCreate(Bundle b){
  super.onCreate(b);
  String name=getIntent().getComponent().getClassName();
  startActivity(new Intent(this,MainActivity.class).setAction(name.endsWith(".GymIcon")?"gym":"panel")
    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP));
  finish();
 }
}
