sub init()
    m.top.backgroundColor = "0x101014FF"
    m.app = m.top.findNode("cloudStreamApp")
    if m.app <> invalid then m.app.setFocus(true)
end sub
