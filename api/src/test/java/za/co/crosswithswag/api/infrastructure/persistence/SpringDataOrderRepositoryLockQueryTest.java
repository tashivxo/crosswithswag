package za.co.crosswithswag.api.infrastructure.persistence;

import static org.assertj.core.api.Assertions.assertThat;

import java.lang.reflect.Method;
import org.junit.jupiter.api.Test;
import org.springframework.data.jpa.repository.Query;

class SpringDataOrderRepositoryLockQueryTest {

	@Test
	void findByRefForUpdateJpqlLocksOrderWithoutJoinFetchOnLines() throws NoSuchMethodException {
		Method locked = SpringDataOrderRepository.class.getDeclaredMethod("findByRefForUpdate", String.class);
		Query query = locked.getAnnotation(Query.class);
		assertThat(query).isNotNull();
		String jpql = query.value().toLowerCase();
		assertThat(jpql).doesNotContain("join");
		assertThat(jpql).doesNotContain("fetch");
		assertThat(jpql).contains("orderentity");
		assertThat(jpql).contains("where");
	}

	@Test
	void findByRefJpqlStillEagerFetchesLines() throws NoSuchMethodException {
		Method byRef = SpringDataOrderRepository.class.getDeclaredMethod("findByRef", String.class);
		Query query = byRef.getAnnotation(Query.class);
		assertThat(query).isNotNull();
		String jpql = query.value().toLowerCase();
		assertThat(jpql).contains("join fetch");
		assertThat(jpql).contains("lines");
	}
}