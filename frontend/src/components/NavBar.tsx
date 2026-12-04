import { useNavigate } from "react-router-dom"


const Navbar = () =>{
    const navigate = useNavigate();

        return(
            <nav>
            <button onClick={() => navigate("/home")}>Home</button>
            <button onClick={() => navigate("/activities")}>Activite</button>
            
            
            </nav>
        )
    
}
export default Navbar