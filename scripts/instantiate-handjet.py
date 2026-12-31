# Makes static Handjet Regular and Bold files from the official variable font.
# Instantiating is needed because Word 2016 and 2019 do not use variable fonts reliably.
# The outlines stay the default Handjet drawing; only the unused variation data is removed,
# and the names are set to Handjet / Handjet Bold so Word shows one family.
import sys
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

source, regular, bold = sys.argv[1:4]


def set_name(font, name_id, value):
    font["name"].setName(value, name_id, 3, 1, 0x409)
    font["name"].setName(value, name_id, 1, 0, 0)


def write_instance(weight, subfamily, full_name, postscript, path):
    font = TTFont(source)
    instance = instantiateVariableFont(
        font, {"wght": weight, "ELGR": 1, "ELSH": 2}, inplace=True, updateFontNames=True
    )
    set_name(instance, 1, "Handjet")
    set_name(instance, 2, subfamily)
    set_name(instance, 4, full_name)
    set_name(instance, 6, postscript)
    set_name(instance, 16, "Handjet")
    set_name(instance, 17, subfamily)
    # Keep the files identical on every build, so the installer hashes stay valid.
    instance.recalcTimestamp = False
    instance["head"].created = 2082844800 + 1700000000
    instance["head"].modified = 2082844800 + 1700000000
    instance.save(path)


write_instance(400, "Regular", "Handjet Regular", "Handjet-Regular", regular)
write_instance(700, "Bold", "Handjet Bold", "Handjet-Bold", bold)
