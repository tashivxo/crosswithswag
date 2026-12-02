package za.co.crosswithswag.api.infrastructure.persistence;

import jakarta.persistence.LockModeType;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SpringDataOrderRepository extends JpaRepository<OrderEntity, UUID> {

	Optional<OrderEntity> findByRef(String ref);

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("SELECT o FROM OrderEntity o WHERE o.ref = :ref")
	Optional<OrderEntity> findByRefForUpdate(@Param("ref") String ref);

	Optional<OrderEntity> findByRefAndEmailIgnoreCase(String ref, String email);
}
