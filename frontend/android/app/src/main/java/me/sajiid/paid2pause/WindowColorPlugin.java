package me.sajiid.paid2pause;

import android.graphics.Color;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** On older WebViews the page cannot draw behind the system bars, so the window colour shows there. */
@CapacitorPlugin(name = "WindowColor")
public class WindowColorPlugin extends Plugin {

    @PluginMethod
    public void set(PluginCall call) {
        String color = call.getString("color", "");
        if (!color.matches("#[0-9a-fA-F]{6}")) {
            call.reject("Expected a #rrggbb color");
            return;
        }
        getActivity().runOnUiThread(() -> {
            getActivity().getWindow().getDecorView().setBackgroundColor(Color.parseColor(color));
            call.resolve();
        });
    }
}
